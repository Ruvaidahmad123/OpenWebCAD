import React, { useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
// @ts-ignore
import DxfParser from 'dxf-parser';
import { FaMousePointer, FaHandPaper, FaSquare, FaCircle, FaEraser, FaSave } from 'react-icons/fa';

interface CadCanvasProps {
    svgUrl: string | null;
}

// Add custom properties to extend Fabric type for temporary state
interface ExtendedCanvas extends fabric.Canvas {
    isDragging?: boolean;
    lastPosX?: number;
    lastPosY?: number;
}

export const CadCanvas: React.FC<CadCanvasProps> = ({ svgUrl }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
    const [activeTool, setActiveTool] = useState<'select' | 'pan' | 'line' | 'rect' | 'circle'>('select');

    // Initialize Canvas
    useEffect(() => {
        if (canvasRef.current && !canvas) {
            const newCanvas = new fabric.Canvas(canvasRef.current, {
                width: window.innerWidth,
                height: window.innerHeight - 100, // Leave space for toolbar
                backgroundColor: '#f0f0f0',
                isDrawingMode: false,
                selection: true
            });

            const extCanvas = newCanvas as ExtendedCanvas;

            // Pan implementation
            newCanvas.on('mouse:down', (opt) => {
                const evt = opt.e;
                if (activeTool === 'pan' || evt.altKey === true) {
                    extCanvas.isDragging = true;
                    extCanvas.selection = false;
                    if ('clientX' in evt) {
                        extCanvas.lastPosX = evt.clientX;
                        extCanvas.lastPosY = evt.clientY;
                    } else if ('touches' in evt && evt.touches.length > 0) {
                        extCanvas.lastPosX = evt.touches[0].clientX;
                        extCanvas.lastPosY = evt.touches[0].clientY;
                    }
                }
            });

            newCanvas.on('mouse:move', (opt) => {
                if (extCanvas.isDragging) {
                    const e = opt.e;
                    const vpt = newCanvas.viewportTransform;
                    if (vpt && extCanvas.lastPosX !== undefined && extCanvas.lastPosY !== undefined) {
                        let clientX = 0;
                        let clientY = 0;
                        if ('clientX' in e) {
                            clientX = e.clientX;
                            clientY = e.clientY;
                        } else if ('touches' in e && e.touches.length > 0) {
                            clientX = e.touches[0].clientX;
                            clientY = e.touches[0].clientY;
                        }

                        if (clientX && clientY) {
                            vpt[4] += clientX - extCanvas.lastPosX;
                            vpt[5] += clientY - extCanvas.lastPosY;
                            newCanvas.requestRenderAll();
                            extCanvas.lastPosX = clientX;
                            extCanvas.lastPosY = clientY;
                        }
                    }
                }
            });

            newCanvas.on('mouse:up', () => {
                if (newCanvas.viewportTransform) {
                    newCanvas.setViewportTransform(newCanvas.viewportTransform);
                }
                extCanvas.isDragging = false;
                extCanvas.selection = true;
            });

            // Zoom implementation
            newCanvas.on('mouse:wheel', (opt) => {
                const delta = opt.e.deltaY;
                let zoom = newCanvas.getZoom();
                zoom *= 0.999 ** delta;
                if (zoom > 20) zoom = 20;
                if (zoom < 0.01) zoom = 0.01;
                newCanvas.zoomToPoint(new fabric.Point(opt.e.offsetX, opt.e.offsetY), zoom);
                opt.e.preventDefault();
                opt.e.stopPropagation();
            });

            setCanvas(newCanvas);

            // Resize handler
            window.addEventListener('resize', () => {
                newCanvas.setDimensions({
                    width: window.innerWidth,
                    height: window.innerHeight - 100
                });
            });
        }
    }, [canvasRef]); // Removed activeTool from dependency here to avoid re-init

    // Update tool mode
    useEffect(() => {
        if (!canvas) return;

        canvas.isDrawingMode = activeTool === 'line'; // Simplified check

        if (activeTool === 'pan') {
            canvas.defaultCursor = 'grab';
            canvas.selection = false;
        } else {
            canvas.defaultCursor = 'default';
            canvas.selection = activeTool === 'select';
        }

        // Disable object selection when not in select mode
        canvas.forEachObject((obj) => {
            obj.selectable = activeTool === 'select';
            obj.evented = activeTool === 'select';
        });

        canvas.requestRenderAll();

    }, [activeTool, canvas]);



    // ... (imports)

    // ... (inside CadCanvas)

    // Load File
    useEffect(() => {
        if (canvas && svgUrl) {
            console.log("Loading file from:", svgUrl);

            const isDxf = svgUrl.toLowerCase().endsWith('.dxf');

            if (isDxf) {
                fetch(svgUrl)
                    .then(res => res.text())
                    .then(text => {
                        const parser = new DxfParser();
                        try {
                            const dxf = parser.parseSync(text);
                            if (!dxf || !dxf.entities) return;

                            const objects: fabric.Object[] = [];

                            dxf.entities.forEach((entity: any) => {
                                if (entity.type === 'LINE') {
                                    const line = new fabric.Line([entity.vertices[0].x, entity.vertices[0].y, entity.vertices[1].x, entity.vertices[1].y], {
                                        stroke: 'black',
                                        strokeWidth: 2
                                    });
                                    objects.push(line);
                                } else if (entity.type === 'LWPOLYLINE' || entity.type === 'POLYLINE') {
                                    const points = entity.vertices.map((v: any) => ({ x: v.x, y: v.y }));
                                    const poly = new fabric.Polyline(points, {
                                        stroke: 'black',
                                        fill: 'transparent',
                                        strokeWidth: 2
                                    });
                                    objects.push(poly);
                                } else if (entity.type === 'CIRCLE') {
                                    const circle = new fabric.Circle({
                                        left: entity.center.x - entity.radius,
                                        top: entity.center.y - entity.radius,
                                        radius: entity.radius,
                                        stroke: 'black',
                                        fill: 'transparent',
                                        strokeWidth: 2
                                    });
                                    objects.push(circle);
                                }
                                // Add more mappings as needed (ARC, SPLINE, etc.)
                            });

                            if (objects.length > 0) {
                                const group = new fabric.Group(objects);

                                // Scale to fit
                                const scaleX = (canvas.width! * 0.8) / group.width!;
                                const scaleY = (canvas.height! * 0.8) / group.height!;
                                const scale = Math.min(scaleX || 1, scaleY || 1);

                                group.set({
                                    left: canvas.width! / 2,
                                    top: canvas.height! / 2,
                                    originX: 'center',
                                    originY: 'center',
                                    scaleX: scale,
                                    scaleY: scale
                                });

                                // Add to canvas (ungrouped for editing)
                                const items = group.getObjects();
                                items.forEach(obj => {
                                    // Transform coordinates to canvas space
                                    obj.set({
                                        left: (obj.left! * scale) + (canvas.width! / 2 - (group.width! * scale) / 2),
                                        top: (obj.top! * scale) + (canvas.height! / 2 - (group.height! * scale) / 2),
                                        scaleX: (obj.scaleX || 1) * scale,
                                        scaleY: (obj.scaleY || 1) * scale
                                    });
                                    canvas.add(obj);
                                });
                                canvas.renderAll();
                            }

                        } catch (err) {
                            console.error("Error parsing DXF:", err);
                        }
                    })
                    .catch(e => console.error("Error fetching DXF:", e));

            } else {
                // SVG Handler
                fabric.loadSVGFromURL(svgUrl).then(({ objects, options }) => {
                    const validObjects = objects.filter(obj => obj !== null) as fabric.FabricObject[];
                    const group = fabric.util.groupSVGElements(validObjects, options);

                    // Scale to fit
                    const scaleX = (canvas.width! * 0.8) / group.width;
                    const scaleY = (canvas.height! * 0.8) / group.height;
                    const scale = Math.min(scaleX, scaleY);

                    group.set({
                        left: canvas.width! / 2,
                        top: canvas.height! / 2,
                        originX: 'center',
                        originY: 'center',
                        scaleX: scale,
                        scaleY: scale
                    });

                    // Ungroup for individual editing
                    if (group.type === 'group') {
                        const items = (group as fabric.Group).getObjects();
                        items.forEach(obj => {
                            obj.set({
                                left: (obj.left! * scale) + (canvas.width! / 2 - (group.width * scale) / 2),
                                top: (obj.top! * scale) + (canvas.height! / 2 - (group.height * scale) / 2),
                                scaleX: (obj.scaleX || 1) * scale,
                                scaleY: (obj.scaleY || 1) * scale
                            });
                            canvas.add(obj);
                        });
                    } else {
                        canvas.add(group);
                    }

                    canvas.renderAll();
                }).catch(err => {
                    console.error("Error loading SVG:", err);
                });
            }
        }
    }, [svgUrl, canvas]);

    // Shape adding implementations
    const addRect = () => {
        if (!canvas) return;
        const rect = new fabric.Rect({
            left: 100,
            top: 100,
            fill: 'transparent',
            stroke: 'black',
            strokeWidth: 2,
            width: 100,
            height: 100
        });
        canvas.add(rect);
        setActiveTool('select');
    };

    const addCircle = () => {
        if (!canvas) return;
        const circle = new fabric.Circle({
            left: 200,
            top: 100,
            fill: 'transparent',
            stroke: 'black',
            strokeWidth: 2,
            radius: 50
        });
        canvas.add(circle);
        setActiveTool('select');
    };

    const deleteSelected = () => {
        if (!canvas) return;
        const activeObjects = canvas.getActiveObjects();
        if (activeObjects.length) {
            canvas.discardActiveObject();
            activeObjects.forEach((obj) => {
                canvas.remove(obj);
            });
        }
    };

    const exportSvg = () => {
        if (!canvas) return;
        const svg = canvas.toSVG();
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'drawing.svg';
        a.click();
    };

    return (
        <div>
            <div style={{
                height: '60px',
                background: '#333',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                padding: '0 20px',
                gap: '15px'
            }}>
                <button title="Select" onClick={() => setActiveTool('select')} style={{ background: activeTool === 'select' ? '#555' : 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: '8px' }}><FaMousePointer /></button>
                <button title="Pan" onClick={() => setActiveTool('pan')} style={{ background: activeTool === 'pan' ? '#555' : 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: '8px' }}><FaHandPaper /></button>
                <div style={{ width: '1px', height: '30px', background: '#666', margin: '0 5px' }}></div>
                <button title="Rectangle" onClick={addRect} style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: '8px' }}><FaSquare /></button>
                <button title="Circle" onClick={addCircle} style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: '8px' }}><FaCircle /></button>
                <div style={{ width: '1px', height: '30px', background: '#666', margin: '0 5px' }}></div>
                <button title="Delete Selected" onClick={deleteSelected} style={{ background: 'transparent', border: 'none', color: 'red', cursor: 'pointer', padding: '8px' }}><FaEraser /></button>
                <div style={{ flexGrow: 1 }}></div>
                <button title="Export SVG" onClick={exportSvg} style={{ background: '#28a745', border: 'none', color: 'white', cursor: 'pointer', padding: '8px 15px', borderRadius: '4px' }}><FaSave /> Export</button>

            </div>
            <canvas ref={canvasRef} />
        </div>
    );
};
