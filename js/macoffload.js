import { app } from "/scripts/app.js";

const BADGE_RADIUS = 7;
const BADGE_MARGIN = 16;
const TITLE_CENTER_Y = -15;

function badgeCenter(nodeWidth) {
    return [nodeWidth - BADGE_MARGIN, TITLE_CENTER_Y];
}

function showBadge(nodeWidth, collapsed) {
    return !collapsed && nodeWidth >= 120;
}

function hitsBadge(pos, nodeWidth) {
    const [cx, cy] = badgeCenter(nodeWidth);
    return (
        pos[0] >= cx - 10 && pos[0] <= cx + 10 &&
        pos[1] >= cy - 11 && pos[1] <= cy + 11
    );
}

function getNodeClass(node) {
    return node?.comfyClass || node?.type || node?.constructor?.comfyClass || node?.constructor?.name || "";
}

function isMacOffloadNode(node) {
    return getNodeClass(node).startsWith("MACOFFLOAD_");
}

function chainCallback(proto, name, fn) {
    const prior = proto[name];
    proto[name] = function (...args) {
        const result = prior?.apply(this, args);
        fn.apply(this, args);
        return result;
    };
}

function chainHandler(proto, name, fn) {
    const prior = proto[name];
    proto[name] = function (...args) {
        const result = prior?.apply(this, args);
        const handled = fn.apply(this, args);
        return result || handled;
    };
}

function openHelpDialog(node) {
    const nodeData = node.constructor?.nodeData || {};
    const title = node.title || nodeData.display_name || "About this node";
    const description = (
        nodeData.description ||
        "Offloads Text Encoder forward passes to a remote macOS server running on Apple Silicon MPS."
    );

    const container = document.createElement("div");
    container.style.maxWidth = "520px";
    container.style.lineHeight = "1.5";
    container.style.fontSize = "13px";
    container.style.color = "#ccc";
    container.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

    // Title Header
    const h = document.createElement("h3");
    h.textContent = title;
    h.style.marginTop = "0";
    h.style.marginBottom = "10px";
    h.style.color = "#fff";
    h.style.borderBottom = "1px solid rgba(255,255,255,0.15)";
    h.style.paddingBottom = "8px";
    container.appendChild(h);

    // Description text
    const descP = document.createElement("p");
    descP.textContent = description;
    descP.style.marginBottom = "14px";
    descP.style.color = "#ddd";
    container.appendChild(descP);

    // Server Configuration Info
    const cfgHead = document.createElement("h4");
    cfgHead.textContent = "Server Configuration";
    cfgHead.style.margin = "12px 0 6px 0";
    cfgHead.style.color = "#61afef";
    container.appendChild(cfgHead);

    const cfgDesc = document.createElement("p");
    cfgDesc.style.fontSize = "12px";
    cfgDesc.textContent =
        "Configure the remote Mac address by editing 'macoffload_config.json' in the custom node directory or by setting the MACOFFLOAD_SERVER_URL environment variable.";
    container.appendChild(cfgDesc);

    // Mac Server Quick Verification
    const srvHead = document.createElement("h4");
    srvHead.textContent = "Mac Server Quick Verification";
    srvHead.style.margin = "12px 0 6px 0";
    srvHead.style.color = "#e5c07b";
    container.appendChild(srvHead);

    const srvP = document.createElement("div");
    srvP.style.background = "rgba(0,0,0,0.25)";
    srvP.style.padding = "8px 10px";
    srvP.style.borderRadius = "4px";
    srvP.style.fontSize = "12px";
    srvP.innerHTML = `
        <div>- <strong>Start server on Mac:</strong> <code>python server.py --port 8288</code></div>
        <div style="margin-top: 4px;">- <strong>Probe health:</strong> <code>http://&lt;mac-ip&gt;:8288/health</code></div>
        <div style="margin-top: 4px;">- <strong>Network check:</strong> Ensure Mac and Windows PC are on the same LAN subnet.</div>
    `;
    container.appendChild(srvP);

    if (app.ui?.dialog?.show) {
        app.ui.dialog.show(container);
    } else {
        // Fallback simple modal overlay
        const overlay = document.createElement("div");
        overlay.style.position = "fixed";
        overlay.style.top = "0";
        overlay.style.left = "0";
        overlay.style.width = "100vw";
        overlay.style.height = "100vh";
        overlay.style.backgroundColor = "rgba(0,0,0,0.7)";
        overlay.style.display = "flex";
        overlay.style.alignItems = "center";
        overlay.style.justifyContent = "center";
        overlay.style.zIndex = "99999";

        const box = document.createElement("div");
        box.style.background = "#202020";
        box.style.padding = "20px";
        box.style.borderRadius = "8px";
        box.style.maxWidth = "550px";
        box.style.boxShadow = "0 4px 20px rgba(0,0,0,0.6)";

        const closeBtn = document.createElement("button");
        closeBtn.textContent = "Close";
        closeBtn.style.marginTop = "14px";
        closeBtn.style.padding = "6px 16px";
        closeBtn.style.background = "#444";
        closeBtn.style.color = "#fff";
        closeBtn.style.border = "none";
        closeBtn.style.borderRadius = "4px";
        closeBtn.style.cursor = "pointer";
        closeBtn.onclick = () => document.body.removeChild(overlay);

        box.appendChild(container);
        box.appendChild(closeBtn);
        overlay.appendChild(box);
        document.body.appendChild(overlay);
    }
}

function installHelpBadge(node) {
    chainCallback(node, "onDrawForeground", function (ctx) {
        if (!showBadge(this.size?.[0] ?? 0, this.flags?.collapsed)) return;
        const [x, y] = badgeCenter(this.size[0]);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, BADGE_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(155, 162, 170, 0.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "rgba(155, 162, 170, 0.85)";
        ctx.font = "bold 9px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", x, y + 0.5);
        ctx.restore();
    });

    chainHandler(node, "onMouseDown", function (event, pos) {
        if (!showBadge(this.size?.[0] ?? 0, this.flags?.collapsed)) return false;
        if (!pos || !hitsBadge(pos, this.size[0])) return false;
        openHelpDialog(this);
        return true;
    });
}

function installActionButtons(node) {
    // Fetch Models button
    node.addWidget("button", "🔄 Fetch Models from Server", null, async () => {
        const modelNameWidget = node.widgets?.find(w => w.name === "model_name");
        if (!modelNameWidget) return;

        try {
            const proxyRes = await fetch("/macoffload/models");
            if (!proxyRes.ok) {
                const errBody = await proxyRes.json().catch(() => null);
                const msg = errBody?.error || `HTTP ${proxyRes.status}: ${proxyRes.statusText}`;
                throw new Error(msg);
            }

            const data = await proxyRes.json();
            const allModels = data.models || [];
            if (!allModels.length) {
                alert(
                    "Connected to Mac server, but no models were found in the server's models directory.\n\n" +
                    "Please verify that your model folders (e.g. Qwen3-VL-4b-Heretic) are placed directly inside the models directory on your Mac.\n" +
                    "Check the Mac server terminal output for the exact scanned directory."
                );
                return;
            }

            const modelTypes = data.model_types || {};
            const nodeClass = getNodeClass(node);
            const isFlux = nodeClass.includes("CLIPTextEncode") || nodeClass.includes("Flux");
            const isQwen = nodeClass.includes("QwenImage") || nodeClass.includes("Qwen");

            let filtered = allModels;
            if (isFlux) {
                const matched = allModels.filter(m => {
                    const type = modelTypes[m];
                    if (type === "flux_klein" || type === "flux3_klein") return true;
                    const lower = m.toLowerCase();
                    // Prioritize Qwen3-VL-4B as Flux.3 Klein text encoder even if server tagged it otherwise
                    if (lower.includes("qwen3") && lower.includes("4b")) return true;
                    if (type === "qwen_image") return false;
                    return lower.includes("flux");
                });
                if (matched.length > 0) filtered = matched;
            } else if (isQwen) {
                const matched = allModels.filter(m => {
                    const type = modelTypes[m];
                    const lower = m.toLowerCase();
                    // Exclude Qwen3-VL-4B (it belongs to Flux.3 Klein)
                    if (lower.includes("qwen3") && lower.includes("4b")) return false;
                    if (type === "qwen_image") return true;
                    if (type === "flux_klein" || type === "flux3_klein") return false;
                    return lower.includes("image") || (lower.includes("qwen") && !lower.includes("4b"));
                });
                if (matched.length > 0) filtered = matched;
            }

            console.log("[MacOffload] Fetched models from server:", {
                allModels,
                modelTypes,
                filtered,
                nodeClass,
            });

            const targetList = filtered.length > 0 ? filtered : allModels;
            const currentValue = modelNameWidget.value;

            modelNameWidget.options = modelNameWidget.options || {};
            modelNameWidget.options.values = targetList;

            // Retain existing model name if present in new list (preserves workflow memory)
            if (targetList.includes(currentValue)) {
                modelNameWidget.value = currentValue;
            } else {
                modelNameWidget.value = targetList[0];
            }

            if (modelNameWidget.callback) {
                modelNameWidget.callback(modelNameWidget.value);
            }
            node.setDirtyCanvas?.(true, true);
            app.graph?.setDirtyCanvas?.(true, true);

            if (app.extensionManager?.toast?.add) {
                app.extensionManager.toast.add({
                    severity: "success",
                    summary: "MacOffload",
                    detail: `Fetched ${targetList.length} models from server: ${targetList.join(", ")}`,
                    life: 4000,
                });
            }
        } catch (err) {
            alert(
                `Failed to fetch models:\n${err.message}\n\nTip: Edit 'macoffload_config.json' or set MACOFFLOAD_SERVER_URL to update your Mac's LAN IP address.`
            );
        }
    });
}

function isModelManagerNode(node) {
    const cls = getNodeClass(node);
    return cls === "MACOFFLOAD_RemoteModelManager" || cls.includes("RemoteModelManager");
}

function drawRoundRect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
    } else {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
}

function installModelManagerWidgets(node) {
    node._dynamicUnloadWidgets = node._dynamicUnloadWidgets || [];

    async function refreshResidentModels() {
        try {
            const res = await fetch("/macoffload/models");
            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.error || `HTTP ${res.status}: ${res.statusText}`);
            }
            const data = await res.json();
            const allModels = data.models || [];
            const resident = data.resident_models || [];
            const maxModels = data.max_models || 1;

            // Remove previous dynamic widgets
            if (node._dynamicUnloadWidgets?.length) {
                for (const w of node._dynamicUnloadWidgets) {
                    const idx = node.widgets?.indexOf(w);
                    if (idx !== -1 && idx !== undefined) {
                        node.widgets.splice(idx, 1);
                    }
                }
                node._dynamicUnloadWidgets = [];
            }

            // Pool capacity status header bar
            const statusWidget = node.addWidget(
                "button",
                `Memory Pool: ${resident.length}/${maxModels}`,
                null,
                () => {}
            );
            statusWidget.draw = function (ctx, n, widget_width, y, H) {
                const margin = 15;
                const w = n.size[0] - margin * 2;
                const h = H || 22;

                ctx.save();
                ctx.fillStyle = "rgba(32, 38, 48, 0.7)";
                drawRoundRect(ctx, margin, y, w, h, 4);
                ctx.fill();
                ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
                ctx.lineWidth = 1;
                ctx.stroke();

                // Capacity text (left)
                ctx.fillStyle = "#9fb3c8";
                ctx.font = "bold 11px system-ui, sans-serif";
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillText(`📊 Memory Pool: ${resident.length} / ${maxModels} Loaded`, margin + 12, y + h / 2);

                // Auto-evict pill (right)
                ctx.fillStyle = "#8395a7";
                ctx.font = "italic 10px system-ui, sans-serif";
                ctx.textAlign = "right";
                ctx.fillText("LRU Auto-Evict Protected", margin + w - 12, y + h / 2);
                ctx.restore();
            };
            node._dynamicUnloadWidgets.push(statusWidget);

            if (allModels.length === 0) {
                const emptyWidget = node.addWidget(
                    "button",
                    "⚠️ No models found in Mac models directory",
                    null,
                    () => {}
                );
                node._dynamicUnloadWidgets.push(emptyWidget);
            } else {
                for (const modelName of allModels) {
                    const isLoaded = resident.includes(modelName);
                    let isActing = false;
                    let actionText = "";

                    const btn = node.addWidget(
                        "button",
                        modelName,
                        null,
                        async function () {
                            if (isActing) return;

                            if (isLoaded) {
                                isActing = true;
                                actionText = "Unloading...";
                                node.setDirtyCanvas?.(true, true);

                                try {
                                    const unloadRes = await fetch("/macoffload/unload", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ model_name: modelName }),
                                    });
                                    if (!unloadRes.ok) {
                                        const errBody = await unloadRes.json().catch(() => null);
                                        throw new Error(errBody?.error || `HTTP ${unloadRes.status}`);
                                    }
                                    if (app.extensionManager?.toast?.add) {
                                        app.extensionManager.toast.add({
                                            severity: "info",
                                            summary: "MacOffload",
                                            detail: `Unloaded '${modelName}' from Mac memory`,
                                            life: 3000,
                                        });
                                    }
                                } catch (err) {
                                    alert(`Failed to unload model '${modelName}':\n${err.message}`);
                                } finally {
                                    await refreshResidentModels();
                                }
                            } else {
                                isActing = true;
                                actionText = "Loading...";
                                node.setDirtyCanvas?.(true, true);

                                try {
                                    const loadRes = await fetch("/macoffload/load", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ model_name: modelName }),
                                    });
                                    if (!loadRes.ok) {
                                        const errBody = await loadRes.json().catch(() => null);
                                        throw new Error(errBody?.error || `HTTP ${loadRes.status}`);
                                    }
                                    if (app.extensionManager?.toast?.add) {
                                        app.extensionManager.toast.add({
                                            severity: "success",
                                            summary: "MacOffload",
                                            detail: `Preloaded '${modelName}' into Mac memory`,
                                            life: 3000,
                                        });
                                    }
                                } catch (err) {
                                    alert(`Failed to load model '${modelName}':\n${err.message}`);
                                } finally {
                                    await refreshResidentModels();
                                }
                            }
                        }
                    );

                    // Custom Three-Column Row Card Renderer
                    btn.draw = function (ctx, n, widget_width, y, H) {
                        const margin = 15;
                        const w = n.size[0] - margin * 2;
                        const h = H || 26;

                        ctx.save();

                        // 1. Card Container Background
                        if (isLoaded) {
                            ctx.fillStyle = "rgba(20, 42, 28, 0.65)";
                            drawRoundRect(ctx, margin, y, w, h, 4);
                            ctx.fill();
                            ctx.strokeStyle = "rgba(46, 204, 113, 0.45)";
                            ctx.lineWidth = 1;
                            ctx.stroke();
                        } else {
                            ctx.fillStyle = "rgba(26, 30, 36, 0.55)";
                            drawRoundRect(ctx, margin, y, w, h, 4);
                            ctx.fill();
                            ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
                            ctx.lineWidth = 1;
                            ctx.stroke();
                        }

                        // 2. Column 1: Status Indicator Badge (fixed at left)
                        const dotX = margin + 14;
                        const dotY = y + h / 2;
                        ctx.beginPath();
                        ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
                        ctx.fillStyle = isLoaded ? "#2ecc71" : "#7f8c8d";
                        ctx.fill();

                        ctx.font = "bold 9px monospace, sans-serif";
                        ctx.textAlign = "left";
                        ctx.textBaseline = "middle";
                        ctx.fillStyle = isLoaded ? "#2ecc71" : "#a4b0be";
                        ctx.fillText(isLoaded ? "LOADED" : "INACTIVE", margin + 24, dotY);

                        // 3. Column 3: Dedicated Action Capsule Button (on right, safely inset)
                        const actionBtnW = 80;
                        const actionBtnH = h - 6;
                        const actionBtnX = margin + w - actionBtnW - 4;
                        const actionBtnY = y + 3;

                        let btnBg = isLoaded ? "#c0392b" : "#0984e3";
                        let btnText = isLoaded ? "🗑️ Unload" : "⚡ Load";
                        if (isActing) {
                            btnBg = "#636e72";
                            btnText = actionText || "...";
                        }

                        ctx.fillStyle = btnBg;
                        drawRoundRect(ctx, actionBtnX, actionBtnY, actionBtnW, actionBtnH, 3);
                        ctx.fill();

                        ctx.font = "bold 10px system-ui, sans-serif";
                        ctx.textAlign = "center";
                        ctx.textBaseline = "middle";
                        ctx.fillStyle = "#ffffff";
                        ctx.fillText(btnText, actionBtnX + actionBtnW / 2, actionBtnY + actionBtnH / 2);

                        // 4. Column 2: Model Name (fixed start at margin + 86, clipped before action button)
                        const textStartX = margin + 88;
                        const maxTextW = actionBtnX - textStartX - 8;

                        ctx.font = "12px system-ui, -apple-system, sans-serif";
                        ctx.textAlign = "left";
                        ctx.textBaseline = "middle";
                        ctx.fillStyle = isLoaded ? "#ffffff" : "#d2d8e2";

                        let displayName = modelName;
                        if (ctx.measureText(displayName).width > maxTextW) {
                            while (displayName.length > 5 && ctx.measureText(displayName + "…").width > maxTextW) {
                                displayName = displayName.slice(0, -1);
                            }
                            displayName += "…";
                        }
                        ctx.fillText(displayName, textStartX, dotY);

                        ctx.restore();
                    };

                    node._dynamicUnloadWidgets.push(btn);
                }

                // If any models are currently loaded, provide clean Unload All button
                if (resident.length > 0) {
                    const unloadAllBtn = node.addWidget(
                        "button",
                        `🧹 Unload All Models (${resident.length})`,
                        null,
                        async function () {
                            const confirmed = confirm(`Unload ALL ${resident.length} model(s) from Mac MPS memory?`);
                            if (!confirmed) return;

                            this.name = "⏳ Purging all models...";
                            node.setDirtyCanvas?.(true, true);

                            try {
                                const unloadRes = await fetch("/macoffload/unload", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({}),
                                });
                                if (!unloadRes.ok) {
                                    const errBody = await unloadRes.json().catch(() => null);
                                    throw new Error(errBody?.error || `HTTP ${unloadRes.status}`);
                                }
                                if (app.extensionManager?.toast?.add) {
                                    app.extensionManager.toast.add({
                                        severity: "info",
                                        summary: "MacOffload",
                                        detail: "All models unloaded from Mac memory",
                                        life: 3000,
                                    });
                                }
                            } catch (err) {
                                alert(`Failed to unload all models:\n${err.message}`);
                            } finally {
                                await refreshResidentModels();
                            }
                        }
                    );
                    unloadAllBtn.draw = function (ctx, n, widget_width, y, H) {
                        const margin = 15;
                        const w = n.size[0] - margin * 2;
                        const h = H || 24;

                        ctx.save();
                        ctx.fillStyle = "rgba(169, 50, 38, 0.25)";
                        drawRoundRect(ctx, margin, y, w, h, 4);
                        ctx.fill();
                        ctx.strokeStyle = "rgba(231, 76, 60, 0.5)";
                        ctx.lineWidth = 1;
                        ctx.stroke();

                        ctx.fillStyle = "#ff7675";
                        ctx.font = "bold 11px system-ui, sans-serif";
                        ctx.textAlign = "center";
                        ctx.textBaseline = "middle";
                        ctx.fillText(`🧹 Unload All Models (${resident.length})`, margin + w / 2, y + h / 2);
                        ctx.restore();
                    };
                    node._dynamicUnloadWidgets.push(unloadAllBtn);
                }
            }

            // Adjust node size to comfortably fit three columns with bottom breathing room
            const computed = node.computeSize();
            node.setSize([
                Math.max(node.size[0] || 0, computed[0] || 0, 440),
                Math.max(computed[1] || 0, 140) + 16,
            ]);
            node.setDirtyCanvas?.(true, true);
            app.graph?.setDirtyCanvas?.(true, true);
        } catch (err) {
            alert(
                `Failed to query models from Mac server:\n${err.message}\n\nTip: Check macoffload_config.json or verify that te-server is running on your Mac.`
            );
        }
    }

    // Static Refresh Button
    node.addWidget("button", "🔄 Refresh Server Status", null, () => {
        refreshResidentModels();
    });

    // Auto-refresh once on creation
    setTimeout(() => {
        refreshResidentModels();
    }, 100);
}

app.registerExtension({
    name: "MacOffload.HelpBadge",
    nodeCreated(node) {
        if (!isMacOffloadNode(node)) return;
        installHelpBadge(node);
        if (isModelManagerNode(node)) {
            installModelManagerWidgets(node);
        } else {
            installActionButtons(node);
        }
    },
    getNodeMenuItems(node) {
        if (!isMacOffloadNode(node)) return [];
        return [
            {
                content: "About this node ❓",
                callback: () => openHelpDialog(node),
            },
        ];
    },
});
