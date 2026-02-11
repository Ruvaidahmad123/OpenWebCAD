import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as fabric from 'fabric';
// @ts-ignore
import DxfParser from 'dxf-parser';
import {
    FaMousePointer, FaHandPaper, FaSquare, FaCircle,
    FaEraser, FaSave, FaMinus, FaFolderOpen, FaSearchPlus,
    FaSearchMinus, FaExpand, FaPen, FaFileDownload, FaSpinner
} from 'react-icons/fa';

type ToolType = 'select' | 'pan' | 'line' | 'rect' | 'circle' | 'pen';

interface CadCanvasProps {
    svgUrl: string | null;
    onOpenFile?: () => void;
}

interface ExtendedCanvas extends fabric.Canvas {
    isDragging?: boolean;
    lastPosX?: number;
    lastPosY?: number;
}

// Full AutoCAD Color Index (ACI) — all 256 standard colors
const ACI_COLORS: string[] = [
    '#000000', // 0 - BYBLOCK
    '#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FFFFFF', '#808080', '#C0C0C0', // 1-9
    '#FF0000', '#FF7F7F', '#A50000', '#A55252', '#7F0000', '#7F3F3F', '#4C0000', '#4C2626', '#260000', '#261313', // 10-19
    '#FF3F00', '#FF9F7F', '#A52900', '#A56752', '#7F1F00', '#7F4F3F', '#4C1300', '#4C2F26', '#260A00', '#261713', // 20-29
    '#FF7F00', '#FFBF7F', '#A55200', '#A57C52', '#7F3F00', '#7F5F3F', '#4C2600', '#4C3926', '#261300', '#261C13', // 30-39
    '#FFBF00', '#FFDF7F', '#A57C00', '#A59152', '#7F5F00', '#7F6F3F', '#4C3900', '#4C4226', '#261C00', '#262113', // 40-49
    '#FFFF00', '#FFFF7F', '#A5A500', '#A5A552', '#7F7F00', '#7F7F3F', '#4C4C00', '#4C4C26', '#262600', '#262613', // 50-59
    '#BFFF00', '#DFFF7F', '#7CA500', '#91A552', '#5F7F00', '#6F7F3F', '#394C00', '#424C26', '#1C2600', '#212613', // 60-69
    '#7FFF00', '#BFFF7F', '#52A500', '#7CA552', '#3F7F00', '#5F7F3F', '#264C00', '#394C26', '#132600', '#1C2613', // 70-79
    '#3FFF00', '#9FFF7F', '#29A500', '#67A552', '#1F7F00', '#4F7F3F', '#134C00', '#2F4C26', '#0A2600', '#172613', // 80-89
    '#00FF00', '#7FFF7F', '#00A500', '#52A552', '#007F00', '#3F7F3F', '#004C00', '#264C26', '#002600', '#132613', // 90-99
    '#00FF3F', '#7FFF9F', '#00A529', '#52A567', '#007F1F', '#3F7F4F', '#004C13', '#264C2F', '#00260A', '#132617', // 100-109
    '#00FF7F', '#7FFFBF', '#00A552', '#52A57C', '#007F3F', '#3F7F5F', '#004C26', '#264C39', '#002613', '#13261C', // 110-119
    '#00FFBF', '#7FFFDF', '#00A57C', '#52A591', '#007F5F', '#3F7F6F', '#004C39', '#264C42', '#00261C', '#132621', // 120-129
    '#00FFFF', '#7FFFFF', '#00A5A5', '#52A5A5', '#007F7F', '#3F7F7F', '#004C4C', '#264C4C', '#002626', '#132626', // 130-139
    '#00BFFF', '#7FDFFF', '#007CA5', '#5291A5', '#005F7F', '#3F6F7F', '#00394C', '#26424C', '#001C26', '#132126', // 140-149
    '#007FFF', '#7FBFFF', '#0052A5', '#527CA5', '#003F7F', '#3F5F7F', '#00264C', '#26394C', '#001326', '#131C26', // 150-159
    '#003FFF', '#7F9FFF', '#0029A5', '#5267A5', '#001F7F', '#3F4F7F', '#00134C', '#262F4C', '#000A26', '#131726', // 160-169
    '#0000FF', '#7F7FFF', '#0000A5', '#5252A5', '#00007F', '#3F3F7F', '#00004C', '#26264C', '#000026', '#131326', // 170-179
    '#3F00FF', '#9F7FFF', '#2900A5', '#6752A5', '#1F007F', '#4F3F7F', '#13004C', '#2F264C', '#0A0026', '#171326', // 180-189
    '#7F00FF', '#BF7FFF', '#5200A5', '#7C52A5', '#3F007F', '#5F3F7F', '#26004C', '#39264C', '#130026', '#1C1326', // 190-199
    '#BF00FF', '#DF7FFF', '#7C00A5', '#9152A5', '#5F007F', '#6F3F7F', '#39004C', '#42264C', '#1C0026', '#211326', // 200-209
    '#FF00FF', '#FF7FFF', '#A500A5', '#A552A5', '#7F007F', '#7F3F7F', '#4C004C', '#4C264C', '#260026', '#261326', // 210-219
    '#FF00BF', '#FF7FDF', '#A5007C', '#A55291', '#7F005F', '#7F3F6F', '#4C0039', '#4C2642', '#26001C', '#261321', // 220-229
    '#FF007F', '#FF7FBF', '#A50052', '#A5527C', '#7F003F', '#7F3F5F', '#4C0026', '#4C2639', '#260013', '#26131C', // 230-239
    '#FF003F', '#FF7F9F', '#A50029', '#A55267', '#7F001F', '#7F3F4F', '#4C0013', '#4C262F', '#26000A', '#261317', // 240-249
    '#333333', '#464646', '#585858', '#6B6B6B', '#808080', '#969696', '#ACACAC', '#C3C3C3', '#E0E0E0', '#FFFFFF', // 250-255 (grays)
];

// Global reference to current DXF data for layer color lookups
let currentDxfRef: any = null;

function getEntityColor(entity: any): string {
    const colorIdx = entity.color;

    // True color (24-bit) — dxf-parser may provide this
    if (entity.colorIndex === 0 && entity.color24bit) {
        const r = (entity.color24bit >> 16) & 0xFF;
        const g = (entity.color24bit >> 8) & 0xFF;
        const b = entity.color24bit & 0xFF;
        return `rgb(${r},${g},${b})`;
    }

    // Color index 256 = ByLayer — look up layer's color
    if (colorIdx === 256 || colorIdx == null) {
        if (entity.layer && currentDxfRef?.tables?.layer?.layers) {
            const layerTable = currentDxfRef.tables.layer.layers;
            const layerDef = layerTable[entity.layer];
            if (layerDef && layerDef.color != null && layerDef.color >= 0 && layerDef.color < 256) {
                return ACI_COLORS[layerDef.color] || '#CCCCCC';
            }
        }
        return '#CCCCCC'; // Fallback gray
    }

    // Color index 0 = ByBlock (use parent color; fallback to white)
    if (colorIdx === 0) return '#FFFFFF';

    // Standard ACI color
    if (colorIdx > 0 && colorIdx < 256) {
        return ACI_COLORS[colorIdx];
    }

    return '#CCCCCC';
}


export const CadCanvas: React.FC<CadCanvasProps> = ({ svgUrl, onOpenFile }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fabricRef = useRef<fabric.Canvas | null>(null);
    const [canvasReady, setCanvasReady] = useState(false);
    const [activeTool, setActiveTool] = useState<ToolType>('select');
    const activeToolRef = useRef<ToolType>('select');
    const [zoomLevel, setZoomLevel] = useState(100);
    const [objectCount, setObjectCount] = useState(0);
    const [strokeColor, setStrokeColor] = useState('#00d4ff');
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [strokeWidth, setStrokeWidth] = useState(2);
    const [loading, setLoading] = useState(false);

    // Drawing state refs
    const isDrawingShapeRef = useRef(false);
    const drawStartRef = useRef<{ x: number; y: number } | null>(null);
    const tempShapeRef = useRef<fabric.FabricObject | null>(null);
    const strokeColorRef = useRef('#00d4ff');

    // Keep refs in sync
    useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
    useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);

    const updateObjectCount = useCallback(() => {
        if (fabricRef.current) {
            setObjectCount(fabricRef.current.getObjects().length);
        }
    }, []);

    // ──────── Initialize Canvas ────────
    useEffect(() => {
        if (!canvasRef.current || fabricRef.current) return;

        const c = new fabric.Canvas(canvasRef.current, {
            width: window.innerWidth,
            height: window.innerHeight - 52,
            backgroundColor: '#1e1e2e',
            isDrawingMode: false,
            selection: true,
            preserveObjectStacking: true,
        });

        const ext = c as ExtendedCanvas;
        fabricRef.current = c;

        // ─── Pan ───
        c.on('mouse:down', (opt) => {
            const evt = opt.e;
            const tool = activeToolRef.current;

            if (tool === 'pan' || evt.altKey || (evt as MouseEvent).button === 1) {
                ext.isDragging = true;
                ext.selection = false;
                ext.lastPosX = (evt as MouseEvent).clientX;
                ext.lastPosY = (evt as MouseEvent).clientY;
                return;
            }

            // Shape drawing tools
            if (tool === 'line' || tool === 'rect' || tool === 'circle') {
                const pointer = c.getScenePoint(opt.e);
                isDrawingShapeRef.current = true;
                drawStartRef.current = { x: pointer.x, y: pointer.y };
                const color = strokeColorRef.current;

                let shape: fabric.FabricObject;
                if (tool === 'line') {
                    shape = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
                        stroke: color, strokeWidth: 2, selectable: false, evented: false,
                        strokeUniform: true, // Prevent stroke scaling
                    });
                } else if (tool === 'rect') {
                    shape = new fabric.Rect({
                        left: pointer.x, top: pointer.y, width: 0, height: 0,
                        fill: 'transparent', stroke: color, strokeWidth: 2,
                        selectable: false, evented: false,
                        strokeUniform: true, // Prevent stroke scaling
                    });
                } else {
                    shape = new fabric.Circle({
                        left: pointer.x, top: pointer.y, radius: 0,
                        fill: 'transparent', stroke: color, strokeWidth: 2,
                        selectable: false, evented: false,
                        originX: 'center', originY: 'center',
                        strokeUniform: true, // Prevent stroke scaling
                    });
                }
                c.add(shape);
                tempShapeRef.current = shape;
            }
        });

        c.on('mouse:move', (opt) => {
            const e = opt.e;
            if (ext.isDragging) {
                const vpt = c.viewportTransform;
                if (vpt && ext.lastPosX !== undefined && ext.lastPosY !== undefined) {
                    vpt[4] += (e as MouseEvent).clientX - ext.lastPosX;
                    vpt[5] += (e as MouseEvent).clientY - ext.lastPosY;
                    c.requestRenderAll();
                    ext.lastPosX = (e as MouseEvent).clientX;
                    ext.lastPosY = (e as MouseEvent).clientY;
                }
                return;
            }
            if (isDrawingShapeRef.current && drawStartRef.current && tempShapeRef.current) {
                const pointer = c.getScenePoint(opt.e);
                const start = drawStartRef.current;
                const tool = activeToolRef.current;

                if (tool === 'line') {
                    (tempShapeRef.current as fabric.Line).set({ x2: pointer.x, y2: pointer.y });
                } else if (tool === 'rect') {
                    tempShapeRef.current.set({
                        left: Math.min(start.x, pointer.x),
                        top: Math.min(start.y, pointer.y),
                        width: Math.abs(pointer.x - start.x),
                        height: Math.abs(pointer.y - start.y),
                    });
                } else if (tool === 'circle') {
                    const radius = Math.sqrt(Math.pow(pointer.x - start.x, 2) + Math.pow(pointer.y - start.y, 2));
                    (tempShapeRef.current as fabric.Circle).set({ radius });
                }
                c.requestRenderAll();
            }
        });

        c.on('mouse:up', () => {
            if (ext.isDragging) {
                if (c.viewportTransform) c.setViewportTransform(c.viewportTransform);
                ext.isDragging = false;
                ext.selection = activeToolRef.current === 'select';
            }

            if (isDrawingShapeRef.current && tempShapeRef.current) {
                const shape = tempShapeRef.current;
                let tooSmall = false;
                if (shape instanceof fabric.Line) {
                    const dx = (shape.x2 ?? 0) - (shape.x1 ?? 0);
                    const dy = (shape.y2 ?? 0) - (shape.y1 ?? 0);
                    tooSmall = Math.sqrt(dx * dx + dy * dy) < 3;
                } else if (shape instanceof fabric.Rect) {
                    tooSmall = (shape.width ?? 0) < 3 && (shape.height ?? 0) < 3;
                } else if (shape instanceof fabric.Circle) {
                    tooSmall = (shape.radius ?? 0) < 3;
                }
                if (tooSmall) { c.remove(shape); } else {
                    shape.set({ selectable: true, evented: true });
                    c.setActiveObject(shape);
                }
                isDrawingShapeRef.current = false;
                drawStartRef.current = null;
                tempShapeRef.current = null;
                c.requestRenderAll();
                updateObjectCount();
            }
        });

        // Zoom
        c.on('mouse:wheel', (opt) => {
            const delta = opt.e.deltaY;
            let zoom = c.getZoom();
            zoom *= 0.999 ** delta;
            zoom = Math.max(0.01, Math.min(20, zoom));
            c.zoomToPoint(new fabric.Point(opt.e.offsetX, opt.e.offsetY), zoom);
            setZoomLevel(Math.round(zoom * 100));
            opt.e.preventDefault();
            opt.e.stopPropagation();
        });

        c.on('object:added', updateObjectCount);
        c.on('object:removed', updateObjectCount);
        c.on('path:created', (opt: any) => {
            const path = opt.path;
            if (path) {
                path.set({ strokeUniform: true, selectable: true, evented: true });
                c.requestRenderAll();
            }
        });
        setCanvasReady(true);

        const handleResize = () => {
            c.setDimensions({ width: window.innerWidth, height: window.innerHeight - 52 });
        };
        window.addEventListener('resize', handleResize);

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Delete' || e.key === 'Backspace') {
                if (document.activeElement?.tagName === 'INPUT') return;
                const active = c.getActiveObjects();
                if (active.length) {
                    c.discardActiveObject();
                    active.forEach((obj) => c.remove(obj));
                    c.requestRenderAll();
                }
            }
            if (e.key === 'Escape') {
                c.discardActiveObject();
                c.requestRenderAll();
                setActiveTool('select');
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', handleKeyDown);
            c.dispose();
            fabricRef.current = null;
        };
    }, []);

    // ──────── Update tool mode ────────
    useEffect(() => {
        const c = fabricRef.current;
        if (!c) return;

        if (activeTool === 'pen') {
            c.isDrawingMode = true;
            c.freeDrawingBrush = new fabric.PencilBrush(c);
            c.freeDrawingBrush.color = strokeColor;
            c.freeDrawingBrush.width = strokeWidth;
            c.selection = false;
        } else {
            c.isDrawingMode = false;
            c.selection = activeTool === 'select';
        }

        const cursors: Record<ToolType, string> = {
            select: 'default', pan: 'grab', line: 'crosshair',
            rect: 'crosshair', circle: 'crosshair', pen: 'crosshair',
        };
        c.defaultCursor = cursors[activeTool] || 'default';

        c.forEachObject((obj) => {
            obj.selectable = activeTool === 'select';
            obj.evented = activeTool === 'select';
        });
        c.requestRenderAll();
    }, [activeTool, canvasReady, strokeColor, strokeWidth]);

    // ──────── Load SVG / DXF file ────────
    useEffect(() => {
        const c = fabricRef.current;
        if (!c || !svgUrl) return;

        console.log('Loading file from:', svgUrl);
        c.clear();
        c.backgroundColor = '#1e1e2e';

        let isCancelled = false;

        const isDxf = svgUrl.toLowerCase().endsWith('.dxf');

        if (isDxf) {
            setLoading(true);
            fetch(svgUrl)
                .then((res) => res.text())
                .then((text) => {
                    if (isCancelled) return;
                    const parser = new DxfParser();
                    try {
                        const dxf = parser.parseSync(text);
                        if (!dxf || !dxf.entities) {
                            console.error('DXF parsed but no entities found');
                            if (!isCancelled) setLoading(false);
                            return; // IMPORTANT: stop processing
                        }

                        console.log(`DXF loaded: ${dxf.entities.length} entities`);

                        // Set global ref for layer color lookups
                        currentDxfRef = dxf;

                        // --- DIAGNOSTIC: Entity type distribution ---
                        const typeCounts: Record<string, number> = {};
                        dxf.entities.forEach((e: any) => {
                            typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
                        });
                        console.log('Entity type distribution:', typeCounts);

                        // --- DIAGNOSTIC: Blocks ---
                        if (dxf.blocks) {
                            const blockNames = Object.keys(dxf.blocks as any);
                            console.log(`Blocks: ${blockNames.length}`, blockNames.slice(0, 20));
                        }

                        // --- DIAGNOSTIC: Layers and colors ---
                        if (dxf.tables?.layer?.layers) {
                            const layers = dxf.tables.layer.layers as any;
                            const layerNames = Object.keys(layers);
                            console.log(`Layers: ${layerNames.length}`);
                            layerNames.slice(0, 20).forEach(name => {
                                const l = layers[name];
                                console.log(`  Layer "${name}": color=${l.color}, colorIndex=${l.colorIndex}`);
                            });
                        }

                        // --- DIAGNOSTIC: Sample entities with colors ---
                        dxf.entities.slice(0, 10).forEach((e: any, i: number) => {
                            console.log(`Entity[${i}]: type=${e.type} color=${e.color} layer="${e.layer}" → resolved=${getEntityColor(e)}`);
                        });

                        // --- SMART BOUNDING BOX: Collect all points, then filter outliers ---
                        const allPoints: { x: number; y: number }[] = [];

                        const collectPoint = (x: number, y: number) => {
                            if (isFinite(x) && isFinite(y)) allPoints.push({ x, y });
                        };

                        const collectBounds = (entities: any[], offsetX = 0, offsetY = 0) => {
                            entities.forEach((entity: any) => {
                                if (entity.type === 'LINE' && entity.vertices) {
                                    entity.vertices.forEach((v: any) => collectPoint(v.x + offsetX, v.y + offsetY));
                                } else if ((entity.type === 'LWPOLYLINE' || entity.type === 'POLYLINE') && entity.vertices) {
                                    entity.vertices.forEach((v: any) => collectPoint(v.x + offsetX, v.y + offsetY));
                                } else if (entity.type === 'CIRCLE' && entity.center) {
                                    collectPoint(entity.center.x + offsetX, entity.center.y + offsetY);
                                } else if (entity.type === 'ARC' && entity.center) {
                                    collectPoint(entity.center.x + offsetX, entity.center.y + offsetY);
                                } else if (entity.type === 'ELLIPSE' && entity.center) {
                                    collectPoint(entity.center.x + offsetX, entity.center.y + offsetY);
                                } else if (entity.type === 'SPLINE' && entity.controlPoints) {
                                    entity.controlPoints.forEach((v: any) => collectPoint(v.x + offsetX, v.y + offsetY));
                                } else if (entity.type === 'MTEXT' || entity.type === 'TEXT') {
                                    if (entity.position) collectPoint(entity.position.x + offsetX, entity.position.y + offsetY);
                                } else if (entity.type === 'INSERT') {
                                    const block = (dxf.blocks as any)?.[entity.name];
                                    if (block && block.entities) {
                                        collectBounds(block.entities, entity.position.x + offsetX, entity.position.y + offsetY);
                                    }
                                } else if (entity.type === 'HATCH' && entity.boundary) {
                                    entity.boundary.forEach((loop: any) => {
                                        if (loop.edges) {
                                            loop.edges.forEach((edge: any) => {
                                                if (edge.vertex) collectPoint(edge.vertex.x + offsetX, edge.vertex.y + offsetY);
                                                if (edge.vertices) edge.vertices.forEach((v: any) => collectPoint(v.x + offsetX, v.y + offsetY));
                                            });
                                        } else if (loop.polyline) {
                                            loop.polyline.forEach((v: any) => collectPoint(v.x + offsetX, v.y + offsetY));
                                        }
                                    });
                                }
                            });
                        };

                        collectBounds(dxf.entities as any[]);
                        console.log(`Collected ${allPoints.length} coordinate points for bounds`);

                        // Compute robust bounds using IQR-based outlier rejection
                        let minX: number, minY: number, maxX: number, maxY: number;

                        if (allPoints.length === 0) {
                            minX = 0; minY = 0; maxX = 100; maxY = 100;
                        } else {
                            // Helper: loop-based min/max to avoid stack overflow on large arrays
                            const boundsOf = (pts: { x: number; y: number }[]) => {
                                let bMinX = pts[0].x, bMaxX = pts[0].x;
                                let bMinY = pts[0].y, bMaxY = pts[0].y;
                                for (let i = 1; i < pts.length; i++) {
                                    if (pts[i].x < bMinX) bMinX = pts[i].x;
                                    if (pts[i].x > bMaxX) bMaxX = pts[i].x;
                                    if (pts[i].y < bMinY) bMinY = pts[i].y;
                                    if (pts[i].y > bMaxY) bMaxY = pts[i].y;
                                }
                                return { bMinX, bMaxX, bMinY, bMaxY };
                            };

                            if (allPoints.length < 10) {
                                const b = boundsOf(allPoints);
                                minX = b.bMinX; maxX = b.bMaxX; minY = b.bMinY; maxY = b.bMaxY;
                            } else {
                                // IQR-based outlier rejection
                                const sortedX = allPoints.map(p => p.x).sort((a, b) => a - b);
                                const sortedY = allPoints.map(p => p.y).sort((a, b) => a - b);
                                const n = sortedX.length;
                                const q1x = sortedX[Math.floor(n * 0.25)];
                                const q3x = sortedX[Math.floor(n * 0.75)];
                                const iqrX = q3x - q1x;
                                const q1y = sortedY[Math.floor(n * 0.25)];
                                const q3y = sortedY[Math.floor(n * 0.75)];
                                const iqrY = q3y - q1y;

                                const whisker = 3;
                                const loX = q1x - whisker * iqrX;
                                const hiX = q3x + whisker * iqrX;
                                const loY = q1y - whisker * iqrY;
                                const hiY = q3y + whisker * iqrY;

                                const filtered = allPoints.filter(p =>
                                    p.x >= loX && p.x <= hiX && p.y >= loY && p.y <= hiY
                                );

                                console.log(`After IQR outlier rejection: ${filtered.length}/${allPoints.length} points kept`);
                                console.log(`  IQR X: [${loX.toFixed(1)}, ${hiX.toFixed(1)}], IQR Y: [${loY.toFixed(1)}, ${hiY.toFixed(1)}]`);

                                const usePoints = filtered.length > 0 ? filtered : allPoints;
                                const b = boundsOf(usePoints);
                                minX = b.bMinX; maxX = b.bMaxX; minY = b.bMinY; maxY = b.bMaxY;
                            }
                        }

                        const dxfW = maxX - minX || 1;
                        const dxfH = maxY - minY || 1;
                        const cw = c.width!;
                        const ch = c.height!;
                        const padding = 0.9;
                        const scale = Math.min((cw * padding) / dxfW, (ch * padding) / dxfH);
                        const offsetX = (cw - dxfW * scale) / 2;
                        const offsetY = (ch - dxfH * scale) / 2;

                        // Transform function: DXF → canvas (flip Y!)
                        const tx = (x: number) => (x - minX) * scale + offsetX;
                        const ty = (y: number) => (maxY - y) * scale + offsetY; // Y flip

                        console.log(`DXF bounds: (${minX},${minY})→(${maxX},${maxY}), scale=${scale.toFixed(4)}`);

                        // Optimization: Disable render on add
                        c.renderOnAddRemove = false;

                        // Second pass: create fabric objects with transformed coordinates
                        const newObjects: fabric.FabricObject[] = [];

                        // Helper to process entities in chunks
                        const processEntities = async () => {
                            const BATCH_SIZE = 500;
                            let processedCount = 0;

                            // Recursively flatten entities (handle Blocks)
                            // Re-implementing the loop to handle recursion for Blocks logic
                            // effectively we need a function: `createFabricObjects(entity, offsetX, offsetY)`
                            const createFabricObjects = (entity: any, xOff: number, yOff: number): fabric.FabricObject[] => {
                                const objs: fabric.FabricObject[] = [];
                                const color = getEntityColor(entity);
                                const commonProps = {
                                    stroke: color,
                                    strokeWidth: 1,
                                    strokeUniform: true,
                                    selectable: true,
                                    evented: true,
                                    originX: 'center' as const,
                                    originY: 'center' as const,
                                    fill: 'transparent'
                                };

                                const tX = (x: number) => tx(x + xOff);
                                const tY = (y: number) => ty(y + yOff);

                                try {
                                    if (entity.type === 'LINE' && entity.vertices?.length >= 2) {
                                        objs.push(new fabric.Line(
                                            [tX(entity.vertices[0].x), tY(entity.vertices[0].y),
                                            tX(entity.vertices[1].x), tY(entity.vertices[1].y)],
                                            commonProps
                                        ));
                                    } else if ((entity.type === 'LWPOLYLINE' || entity.type === 'POLYLINE') && entity.vertices?.length >= 2) {
                                        const points = entity.vertices.map((v: any) => ({
                                            x: tX(v.x), y: tY(v.y)
                                        }));
                                        if (entity.shape === true || (entity.flag & 1)) {
                                            points.push(points[0]);
                                        }
                                        objs.push(new fabric.Polyline(points, commonProps));
                                    } else if (entity.type === 'CIRCLE' && entity.center) {
                                        const r = entity.radius * scale;
                                        objs.push(new fabric.Circle({
                                            left: tX(entity.center.x) - r,
                                            top: tY(entity.center.y) - r,
                                            radius: r,
                                            ...commonProps,
                                            originX: 'left',
                                            originY: 'top'
                                        }));
                                    } else if (entity.type === 'ARC' && entity.center) {
                                        const cx2 = entity.center.x + xOff;
                                        const cy2 = entity.center.y + yOff;
                                        const r = entity.radius;
                                        const sa = (entity.startAngle || 0) * (Math.PI / 180);
                                        const ea = (entity.endAngle || 360) * (Math.PI / 180);
                                        const segs = 16;
                                        let range = ea - sa;
                                        if (range <= 0) range += 2 * Math.PI;
                                        const step = range / segs;
                                        const pts = [];
                                        for (let i = 0; i <= segs; i++) {
                                            const a = sa + step * i;
                                            pts.push({ x: tx(cx2 + r * Math.cos(a)), y: ty(cy2 + r * Math.sin(a)) });
                                        }
                                        objs.push(new fabric.Polyline(pts, commonProps));
                                    } else if (entity.type === 'ELLIPSE' && entity.center) {
                                        const cx = entity.center.x + xOff;
                                        const cy = entity.center.y + yOff;
                                        const mx = entity.majorAxis.x;
                                        const my = entity.majorAxis.y;
                                        const ratio = entity.axisRatio || 1;
                                        const majorLen = Math.sqrt(mx * mx + my * my);
                                        const angleRad = Math.atan2(my, mx);
                                        const angleDeg = angleRad * (180 / Math.PI);
                                        const rx = majorLen * scale;
                                        const ry = majorLen * ratio * scale;
                                        objs.push(new fabric.Ellipse({
                                            left: tx(cx), top: ty(cy), rx: rx, ry: ry, angle: -angleDeg,
                                            ...commonProps, fill: 'transparent'
                                        }));
                                    } else if (entity.type === 'SPLINE' && entity.controlPoints?.length >= 2) {
                                        const points = entity.controlPoints.map((v: any) => ({
                                            x: tX(v.x), y: tY(v.y)
                                        }));
                                        objs.push(new fabric.Polyline(points, { ...commonProps, fill: 'transparent' }));
                                    } else if ((entity.type === 'MTEXT' || entity.type === 'TEXT') && entity.position) {
                                        const textHeight = (entity.height || 10) * scale;
                                        const textVal = entity.text || entity.string || '';
                                        if (textVal) {
                                            objs.push(new fabric.Text(textVal, {
                                                left: tX(entity.position.x), top: tY(entity.position.y),
                                                fontSize: textHeight, fill: color, fontFamily: 'Arial',
                                                selectable: true, evented: true, originX: 'left', originY: 'bottom', scaleY: -1
                                            }));
                                        }
                                    } else if (entity.type === 'HATCH') {
                                        if (entity.boundary) {
                                            entity.boundary.forEach((loop: any) => {
                                                let d = '';
                                                let first = true;
                                                const addPt = (x: number, y: number) => {
                                                    if (first) { d += `M ${tX(x)} ${tY(y)} `; first = false; }
                                                    else { d += `L ${tX(x)} ${tY(y)} `; }
                                                };
                                                if (loop.edges) {
                                                    loop.edges.forEach((edge: any) => {
                                                        if (edge.type === 'line' && edge.vertex) {
                                                            addPt(edge.vertex.x + xOff, edge.vertex.y + yOff);
                                                        } else if (edge.type === 'arc' && edge.center) {
                                                            // Approximate arch with center/radius? 
                                                            // Complex path 'A' command needs rx ry rotation large-arc sweep x y
                                                            // For now, simpler: treat as straight line to end? No, gap.
                                                            // Let's just create points on arc?
                                                            // NOTE: Dxf parser hatch edges are tricky.
                                                            // Fallback: mostly lines.
                                                        }
                                                    });
                                                } else if (loop.polyline) {
                                                    loop.polyline.forEach((v: any) => addPt(v.x + xOff, v.y + yOff));
                                                }
                                                if (d) {
                                                    d += 'z';
                                                    objs.push(new fabric.Path(d, {
                                                        ...commonProps, fill: color, stroke: color, strokeWidth: 0, opacity: 0.5
                                                    }));
                                                }
                                            });
                                        }
                                    } else if (entity.type === 'INSERT') {
                                        const block = (dxf.blocks as any)[entity.name];
                                        if (block && block.entities) {
                                            const bx = entity.position.x + xOff;
                                            const by = entity.position.y + yOff;
                                            block.entities.forEach((sub: any) => {
                                                objs.push(...createFabricObjects(sub, bx, by));
                                            });
                                        }
                                    }
                                } catch (e) {
                                    // Skip malformed
                                }
                                return objs;
                            };

                            const entities = dxf.entities as any[];
                            for (const entity of entities) {
                                if (isCancelled) return;

                                const objs = createFabricObjects(entity, 0, 0);
                                newObjects.push(...objs);

                                processedCount += objs.length || 1; // Count created objects or source entity
                                if (processedCount % BATCH_SIZE === 0) {
                                    if (isCancelled) return;
                                    // YIELD to main thread to allow UI to update (spinner)
                                    await new Promise(resolve => setTimeout(resolve, 0));
                                }
                            }

                            if (isCancelled) return;

                            // Batch add to canvas
                            if (newObjects.length > 0) {
                                const chunkSize = 1000;
                                for (let i = 0; i < newObjects.length; i += chunkSize) {
                                    if (isCancelled) return;
                                    const chunk = newObjects.slice(i, i + chunkSize);
                                    c.add(...chunk);
                                    if (i + chunkSize < newObjects.length) {
                                        await new Promise(resolve => setTimeout(resolve, 0));
                                    }
                                }
                            }

                            console.log(`Added ${newObjects.length} objects to canvas`);
                            if (!isCancelled) {
                                c.renderOnAddRemove = true;
                                c.requestRenderAll();
                                updateObjectCount();
                                setLoading(false); // Done!
                            }
                        };

                        processEntities();


                    } catch (err) {
                        console.error('Error parsing DXF:', err);
                        if (!isCancelled) setLoading(false);
                    }
                })
                .catch((e) => {
                    console.error('Error fetching DXF:', e);
                    if (!isCancelled) setLoading(false);
                });
        } else {
            // SVG
            fabric.loadSVGFromURL(svgUrl)
                .then(({ objects, options }) => {
                    if (isCancelled) return;
                    const valid = objects.filter((o) => o !== null) as fabric.FabricObject[];
                    if (valid.length === 0) return;

                    const group = fabric.util.groupSVGElements(valid, options);
                    const gw = group.width || 1;
                    const gh = group.height || 1;
                    const cw = c.width!;
                    const ch = c.height!;
                    const scale = Math.min((cw * 0.85) / gw, (ch * 0.85) / gh);

                    // Add as a single group centered on canvas
                    group.set({
                        left: cw / 2, top: ch / 2,
                        originX: 'center', originY: 'center',
                        scaleX: scale, scaleY: scale,
                    });
                    c.add(group);
                    c.requestRenderAll();
                    updateObjectCount();
                })
                .catch((err) => console.error('Error loading SVG:', err));
        }

        return () => {
            isCancelled = true;
        };
    }, [svgUrl, canvasReady]);

    // ──────── Toolbar actions ────────
    const deleteSelected = useCallback(() => {
        const c = fabricRef.current;
        if (!c) return;
        const active = c.getActiveObjects();
        if (active.length) {
            c.discardActiveObject();
            active.forEach((obj) => c.remove(obj));
            c.requestRenderAll();
        }
    }, []);

    const exportSvg = useCallback(() => {
        const c = fabricRef.current;
        if (!c) return;
        const svg = c.toSVG();
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'drawing.svg';
        a.click();
        URL.revokeObjectURL(url);
    }, []);

    const exportDwg = useCallback(async () => {
        const c = fabricRef.current;
        if (!c) return;

        const svg = c.toSVG();
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const formData = new FormData();
        formData.append('file', blob, 'drawing.svg');

        try {
            const resp = await fetch('http://localhost:5217/api/files/export-dwg', {
                method: 'POST',
                body: formData,
            });
            if (!resp.ok) {
                const errText = await resp.text();
                alert('DWG export failed: ' + errText);
                return;
            }
            const dwgBlob = await resp.blob();
            const url = URL.createObjectURL(dwgBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'drawing.dwg';
            a.click();
            URL.revokeObjectURL(url);
        } catch (e: any) {
            alert('DWG export failed: Could not reach backend. ' + e.message);
        }
    }, []);

    const zoomIn = useCallback(() => {
        const c = fabricRef.current; if (!c) return;
        const zoom = Math.min(c.getZoom() * 1.2, 20);
        c.zoomToPoint(new fabric.Point(c.width! / 2, c.height! / 2), zoom);
        setZoomLevel(Math.round(zoom * 100));
    }, []);

    const zoomOut = useCallback(() => {
        const c = fabricRef.current; if (!c) return;
        const zoom = Math.max(c.getZoom() / 1.2, 0.01);
        c.zoomToPoint(new fabric.Point(c.width! / 2, c.height! / 2), zoom);
        setZoomLevel(Math.round(zoom * 100));
    }, []);

    const fitToScreen = useCallback(() => {
        const c = fabricRef.current; if (!c) return;
        c.setViewportTransform([1, 0, 0, 1, 0, 0]);
        setZoomLevel(100);
    }, []);

    // Preset colors for quick pick
    const PRESET_COLORS = [
        '#00d4ff', '#FF0000', '#00FF00', '#FFFF00',
        '#FF00FF', '#FFA500', '#FFFFFF', '#888888',
    ];

    // ToolBtn helper
    const ToolBtn: React.FC<{
        icon: React.ReactNode; label: string; tool?: ToolType;
        onClick?: () => void; danger?: boolean; success?: boolean;
    }> = ({ icon, label, tool, onClick, danger, success }) => {
        const isActive = tool ? activeTool === tool : false;
        return (
            <button
                title={label}
                onClick={tool ? () => setActiveTool(tool) : onClick}
                className={`toolbar-btn${isActive ? ' active' : ''}${danger ? ' danger' : ''}${success ? ' success' : ''}`}
            >
                {icon}
                <span className="toolbar-label">{label}</span>
            </button>
        );
    };

    return (
        <div className="cad-editor">
            <div className="cad-toolbar">
                <div className="toolbar-group">
                    <span className="toolbar-group-label">Navigate</span>
                    <ToolBtn icon={<FaMousePointer />} label="Select" tool="select" />
                    <ToolBtn icon={<FaHandPaper />} label="Pan" tool="pan" />
                </div>

                <div className="toolbar-divider" />

                <div className="toolbar-group">
                    <span className="toolbar-group-label">Draw</span>
                    <ToolBtn icon={<FaPen />} label="Pen" tool="pen" />
                    <ToolBtn icon={<FaMinus />} label="Line" tool="line" />
                    <ToolBtn icon={<FaSquare />} label="Rect" tool="rect" />
                    <ToolBtn icon={<FaCircle />} label="Circle" tool="circle" />
                </div>

                <div className="toolbar-divider" />

                {/* Color Picker */}
                <div className="toolbar-group" style={{ position: 'relative' }}>
                    <span className="toolbar-group-label">Color</span>
                    <button
                        className="toolbar-btn"
                        title="Pick Color"
                        onClick={() => setShowColorPicker(!showColorPicker)}
                    >
                        <div style={{
                            width: 16, height: 16, borderRadius: 3,
                            backgroundColor: strokeColor,
                            border: '2px solid #555',
                        }} />
                        <span className="toolbar-label">Color</span>
                    </button>
                    <input
                        type="range" min="1" max="10" value={strokeWidth}
                        onChange={(e) => setStrokeWidth(Number(e.target.value))}
                        title={`Width: ${strokeWidth}px`}
                        className="stroke-width-slider"
                    />

                    {showColorPicker && (
                        <div className="color-picker-popup">
                            <div className="color-presets">
                                {PRESET_COLORS.map((c) => (
                                    <button
                                        key={c}
                                        className={`color-swatch${strokeColor === c ? ' selected' : ''}`}
                                        style={{ backgroundColor: c }}
                                        onClick={() => { setStrokeColor(c); setShowColorPicker(false); }}
                                    />
                                ))}
                            </div>
                            <input
                                type="color"
                                value={strokeColor}
                                onChange={(e) => setStrokeColor(e.target.value)}
                                className="color-input"
                            />
                        </div>
                    )}
                </div>

                <div className="toolbar-divider" />

                <div className="toolbar-group">
                    <span className="toolbar-group-label">Edit</span>
                    <ToolBtn icon={<FaEraser />} label="Delete" onClick={deleteSelected} danger />
                </div>

                <div className="toolbar-divider" />

                <div className="toolbar-group">
                    <span className="toolbar-group-label">View</span>
                    <ToolBtn icon={<FaSearchPlus />} label="In" onClick={zoomIn} />
                    <ToolBtn icon={<FaSearchMinus />} label="Out" onClick={zoomOut} />
                    <ToolBtn icon={<FaExpand />} label="Fit" onClick={fitToScreen} />
                </div>

                <div className="toolbar-spacer" />

                <div className="toolbar-status">
                    <span>{zoomLevel}%</span>
                    <span className="toolbar-status-divider">|</span>
                    <span>{objectCount} objects</span>
                </div>

                <div className="toolbar-divider" />

                {onOpenFile && (
                    <ToolBtn icon={<FaFolderOpen />} label="Open" onClick={onOpenFile} />
                )}
                <ToolBtn icon={<FaSave />} label="SVG" onClick={exportSvg} success />
                <ToolBtn icon={<FaFileDownload />} label="DWG" onClick={exportDwg} success />
            </div>

            <canvas ref={canvasRef} />

            {loading && (
                <div style={{
                    position: 'absolute', top: 52, left: 0, right: 0, bottom: 0,
                    backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', color: '#00d4ff',
                    flexDirection: 'column', gap: 10, zIndex: 1000
                }}>
                    <FaSpinner className="spin-anim" style={{ fontSize: 40 }} />
                    <span style={{ fontSize: 18, fontWeight: 500 }}>Rendering DXF...</span>
                </div>
            )}
        </div>
    );
};
