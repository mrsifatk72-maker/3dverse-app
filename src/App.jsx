import { useState, useRef, useCallback, useEffect } from "react";

// ── STL Binary Writer ──
function createBinarySTL(triangles) {
  const numTriangles = triangles.length;
  const bufferSize = 84 + numTriangles * 50;
  const buffer = new ArrayBuffer(bufferSize);
  const view = new DataView(buffer);
  for (let i = 0; i < 80; i++) view.setUint8(i, 0);
  view.setUint32(80, numTriangles, true);
  let offset = 84;
  for (const tri of triangles) {
    // normal
    view.setFloat32(offset, tri.normal[0], true); offset += 4;
    view.setFloat32(offset, tri.normal[1], true); offset += 4;
    view.setFloat32(offset, tri.normal[2], true); offset += 4;
    // vertices
    for (const v of tri.vertices) {
      view.setFloat32(offset, v[0], true); offset += 4;
      view.setFloat32(offset, v[1], true); offset += 4;
      view.setFloat32(offset, v[2], true); offset += 4;
    }
    view.setUint16(offset, 0, true); offset += 2;
  }
  return new Blob([buffer], { type: "application/octet-stream" });
}

function computeNormal(v0, v1, v2) {
  const ax = v1[0]-v0[0], ay = v1[1]-v0[1], az = v1[2]-v0[2];
  const bx = v2[0]-v0[0], by = v2[1]-v0[1], bz = v2[2]-v0[2];
  const nx = ay*bz - az*by, ny = az*bx - ax*bz, nz = ax*by - ay*bx;
  const len = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
  return [nx/len, ny/len, nz/len];
}

// ── Lithophane Generator ──
function generateLithophane(imageData, width, height, params) {
  const { maxThickness, minThickness, widthMM, positive } = params;
  const heightMM = (height / width) * widthMM;
  const triangles = [];
  const scaleX = widthMM / width;
  const scaleY = heightMM / height;
  
  // Sample down for performance
  const step = Math.max(1, Math.floor(Math.max(width, height) / 200));
  const sw = Math.floor(width / step);
  const sh = Math.floor(height / step);
  const sScaleX = widthMM / sw;
  const sScaleY = heightMM / sh;

  // Build height map
  const heightMap = [];
  for (let y = 0; y < sh; y++) {
    heightMap[y] = [];
    for (let x = 0; x < sw; x++) {
      const sx = x * step;
      const sy = y * step;
      const idx = (sy * width + sx) * 4;
      const r = imageData[idx], g = imageData[idx+1], b = imageData[idx+2];
      const brightness = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      if (positive) {
        heightMap[y][x] = minThickness + brightness * (maxThickness - minThickness);
      } else {
        heightMap[y][x] = minThickness + (1 - brightness) * (maxThickness - minThickness);
      }
    }
  }

  // Top surface
  for (let y = 0; y < sh - 1; y++) {
    for (let x = 0; x < sw - 1; x++) {
      const x0 = x * sScaleX, x1 = (x+1) * sScaleX;
      const y0 = y * sScaleY, y1 = (y+1) * sScaleY;
      const z00 = heightMap[y][x], z10 = heightMap[y][x+1];
      const z01 = heightMap[y+1][x], z11 = heightMap[y+1][x+1];
      
      const v0 = [x0, y0, z00], v1 = [x1, y0, z10];
      const v2 = [x0, y1, z01], v3 = [x1, y1, z11];
      
      triangles.push({ normal: computeNormal(v0, v1, v2), vertices: [v0, v1, v2] });
      triangles.push({ normal: computeNormal(v1, v3, v2), vertices: [v1, v3, v2] });
    }
  }

  // Bottom surface (flat at z=0)
  for (let y = 0; y < sh - 1; y++) {
    for (let x = 0; x < sw - 1; x++) {
      const x0 = x * sScaleX, x1 = (x+1) * sScaleX;
      const y0 = y * sScaleY, y1 = (y+1) * sScaleY;
      const v0 = [x0, y0, 0], v1 = [x1, y0, 0];
      const v2 = [x0, y1, 0], v3 = [x1, y1, 0];
      triangles.push({ normal: [0,0,-1], vertices: [v0, v2, v1] });
      triangles.push({ normal: [0,0,-1], vertices: [v1, v2, v3] });
    }
  }

  // Side walls
  // Left
  for (let y = 0; y < sh - 1; y++) {
    const y0 = y * sScaleY, y1 = (y+1) * sScaleY;
    const z0 = heightMap[y][0], z1 = heightMap[y+1][0];
    triangles.push({ normal: [-1,0,0], vertices: [[0,y0,0],[0,y1,0],[0,y0,z0]] });
    triangles.push({ normal: [-1,0,0], vertices: [[0,y1,0],[0,y1,z1],[0,y0,z0]] });
  }
  // Right
  const rx = (sw-1) * sScaleX;
  for (let y = 0; y < sh - 1; y++) {
    const y0 = y * sScaleY, y1 = (y+1) * sScaleY;
    const z0 = heightMap[y][sw-1], z1 = heightMap[y+1][sw-1];
    triangles.push({ normal: [1,0,0], vertices: [[rx,y0,0],[rx,y0,z0],[rx,y1,0]] });
    triangles.push({ normal: [1,0,0], vertices: [[rx,y1,0],[rx,y0,z0],[rx,y1,z1]] });
  }
  // Front
  for (let x = 0; x < sw - 1; x++) {
    const x0 = x * sScaleX, x1 = (x+1) * sScaleX;
    const z0 = heightMap[0][x], z1 = heightMap[0][x+1];
    triangles.push({ normal: [0,-1,0], vertices: [[x0,0,0],[x1,0,0],[x0,0,z0]] });
    triangles.push({ normal: [0,-1,0], vertices: [[x1,0,0],[x1,0,z1],[x0,0,z0]] });
  }
  // Back
  const by2 = (sh-1) * sScaleY;
  for (let x = 0; x < sw - 1; x++) {
    const x0 = x * sScaleX, x1 = (x+1) * sScaleX;
    const z0 = heightMap[sh-1][x], z1 = heightMap[sh-1][x+1];
    triangles.push({ normal: [0,1,0], vertices: [[x0,by2,0],[x0,by2,z0],[x1,by2,0]] });
    triangles.push({ normal: [0,1,0], vertices: [[x1,by2,0],[x0,by2,z0],[x1,by2,z1]] });
  }

  return triangles;
}

// ── Extrusion from outline ──
function generateExtrusion(imageData, width, height, params) {
  const { extrudeHeight, widthMM, threshold, invert } = params;
  const heightMM = (height / width) * widthMM;
  const triangles = [];
  const step = Math.max(1, Math.floor(Math.max(width, height) / 250));
  const sw = Math.floor(width / step);
  const sh = Math.floor(height / step);
  const sScaleX = widthMM / sw;
  const sScaleY = heightMM / sh;

  // Binary mask
  const mask = [];
  for (let y = 0; y < sh; y++) {
    mask[y] = [];
    for (let x = 0; x < sw; x++) {
      const sx = x * step, sy = y * step;
      const idx = (sy * width + sx) * 4;
      const brightness = (imageData[idx]*0.299 + imageData[idx+1]*0.587 + imageData[idx+2]*0.114) / 255;
      const alpha = imageData[idx+3] / 255;
      const val = brightness * alpha + (1 - alpha);
      mask[y][x] = invert ? (val >= threshold / 255 ? 1 : 0) : (val < threshold / 255 ? 1 : 0);
    }
  }

  // Base plate (thin 0.6mm)
  const baseZ = 0.6;
  // Full base bottom
  for (let y = 0; y < sh - 1; y++) {
    for (let x = 0; x < sw - 1; x++) {
      const x0 = x*sScaleX, x1 = (x+1)*sScaleX;
      const y0 = y*sScaleY, y1 = (y+1)*sScaleY;
      triangles.push({ normal: [0,0,-1], vertices: [[x0,y0,0],[x0,y1,0],[x1,y0,0]] });
      triangles.push({ normal: [0,0,-1], vertices: [[x1,y0,0],[x0,y1,0],[x1,y1,0]] });
    }
  }
  // Full base top (where no extrusion)
  for (let y = 0; y < sh - 1; y++) {
    for (let x = 0; x < sw - 1; x++) {
      if (mask[y][x] === 0) {
        const x0 = x*sScaleX, x1 = (x+1)*sScaleX;
        const y0 = y*sScaleY, y1 = (y+1)*sScaleY;
        triangles.push({ normal: [0,0,1], vertices: [[x0,y0,baseZ],[x1,y0,baseZ],[x0,y1,baseZ]] });
        triangles.push({ normal: [0,0,1], vertices: [[x1,y0,baseZ],[x1,y1,baseZ],[x0,y1,baseZ]] });
      }
    }
  }

  // Extruded top faces
  const topZ = baseZ + extrudeHeight;
  for (let y = 0; y < sh - 1; y++) {
    for (let x = 0; x < sw - 1; x++) {
      if (mask[y][x] === 1) {
        const x0 = x*sScaleX, x1 = (x+1)*sScaleX;
        const y0 = y*sScaleY, y1 = (y+1)*sScaleY;
        triangles.push({ normal: [0,0,1], vertices: [[x0,y0,topZ],[x1,y0,topZ],[x0,y1,topZ]] });
        triangles.push({ normal: [0,0,1], vertices: [[x1,y0,topZ],[x1,y1,topZ],[x0,y1,topZ]] });
      }
    }
  }

  // Vertical walls between mask and non-mask
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (mask[y][x] !== 1) continue;
      const x0 = x*sScaleX, x1 = (x+1)*sScaleX;
      const y0 = y*sScaleY, y1 = (y+1)*sScaleY;
      // Check 4 neighbors
      if (x === 0 || mask[y][x-1] === 0) {
        triangles.push({ normal: [-1,0,0], vertices: [[x0,y0,baseZ],[x0,y1,baseZ],[x0,y0,topZ]] });
        triangles.push({ normal: [-1,0,0], vertices: [[x0,y1,baseZ],[x0,y1,topZ],[x0,y0,topZ]] });
      }
      if (x === sw-1 || mask[y][x+1] === 0) {
        triangles.push({ normal: [1,0,0], vertices: [[x1,y0,baseZ],[x1,y0,topZ],[x1,y1,baseZ]] });
        triangles.push({ normal: [1,0,0], vertices: [[x1,y1,baseZ],[x1,y0,topZ],[x1,y1,topZ]] });
      }
      if (y === 0 || mask[y-1][x] === 0) {
        triangles.push({ normal: [0,-1,0], vertices: [[x0,y0,baseZ],[x0,y0,topZ],[x1,y0,baseZ]] });
        triangles.push({ normal: [0,-1,0], vertices: [[x1,y0,baseZ],[x0,y0,topZ],[x1,y0,topZ]] });
      }
      if (y === sh-1 || mask[y+1][x] === 0) {
        triangles.push({ normal: [0,1,0], vertices: [[x0,y1,baseZ],[x1,y1,baseZ],[x0,y1,topZ]] });
        triangles.push({ normal: [0,1,0], vertices: [[x1,y1,baseZ],[x1,y1,topZ],[x0,y1,topZ]] });
      }
    }
  }

  // Outer walls of base plate
  const maxX = (sw-1)*sScaleX, maxY = (sh-1)*sScaleY;
  for (let x = 0; x < sw-1; x++) {
    const xa = x*sScaleX, xb = (x+1)*sScaleX;
    triangles.push({ normal: [0,-1,0], vertices: [[xa,0,0],[xb,0,0],[xa,0,baseZ]] });
    triangles.push({ normal: [0,-1,0], vertices: [[xb,0,0],[xb,0,baseZ],[xa,0,baseZ]] });
    triangles.push({ normal: [0,1,0], vertices: [[xa,maxY,0],[xa,maxY,baseZ],[xb,maxY,0]] });
    triangles.push({ normal: [0,1,0], vertices: [[xb,maxY,0],[xa,maxY,baseZ],[xb,maxY,baseZ]] });
  }
  for (let y = 0; y < sh-1; y++) {
    const ya = y*sScaleY, yb = (y+1)*sScaleY;
    triangles.push({ normal: [-1,0,0], vertices: [[0,ya,0],[0,ya,baseZ],[0,yb,0]] });
    triangles.push({ normal: [-1,0,0], vertices: [[0,yb,0],[0,ya,baseZ],[0,yb,baseZ]] });
    triangles.push({ normal: [1,0,0], vertices: [[maxX,ya,0],[maxX,yb,0],[maxX,ya,baseZ]] });
    triangles.push({ normal: [1,0,0], vertices: [[maxX,yb,0],[maxX,yb,baseZ],[maxX,ya,baseZ]] });
  }

  return triangles;
}

// ── 3D Preview (Simple wireframe-ish) ──
function Preview3D({ triangles, width: cw, height: ch }) {
  const canvasRef = useRef(null);
  const [rotation, setRotation] = useState({ x: -0.6, y: 0.4 });
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!triangles || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, cw, ch);

    // Find bounds
    let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity, minZ=Infinity, maxZ=-Infinity;
    for (const t of triangles) {
      for (const v of t.vertices) {
        minX=Math.min(minX,v[0]); maxX=Math.max(maxX,v[0]);
        minY=Math.min(minY,v[1]); maxY=Math.max(maxY,v[1]);
        minZ=Math.min(minZ,v[2]); maxZ=Math.max(maxZ,v[2]);
      }
    }
    const cx = (minX+maxX)/2, cy = (minY+maxY)/2, cz = (minZ+maxZ)/2;
    const range = Math.max(maxX-minX, maxY-minY, maxZ-minZ) || 1;
    const scale = (Math.min(cw, ch) * 0.7) / range;

    const cosX = Math.cos(rotation.x), sinX = Math.sin(rotation.x);
    const cosY = Math.cos(rotation.y), sinY = Math.sin(rotation.y);

    function project(v) {
      let x = v[0]-cx, y = v[1]-cy, z = v[2]-cz;
      let x1 = x*cosY - z*sinY;
      let z1 = x*sinY + z*cosY;
      let y1 = y*cosX - z1*sinX;
      let z2 = y*sinX + z1*cosX;
      return [cw/2 + x1*scale, ch/2 - y1*scale, z2];
    }

    // Sort triangles by average z (painter's algorithm)
    const projected = triangles.map(t => {
      const pv = t.vertices.map(project);
      const avgZ = (pv[0][2]+pv[1][2]+pv[2][2])/3;
      return { pv, avgZ, normal: t.normal };
    });
    projected.sort((a,b) => a.avgZ - b.avgZ);

    // Sample every Nth triangle for performance
    const maxToDraw = 30000;
    const skipRate = Math.max(1, Math.floor(projected.length / maxToDraw));

    for (let i = 0; i < projected.length; i += skipRate) {
      const { pv, normal } = projected[i];
      // Simple lighting
      let nx = normal[0], ny = normal[1], nz = normal[2];
      let nx1 = nx*cosY - nz*sinY;
      let nz1 = nx*sinY + nz*cosY;
      let ny1 = ny*cosX - nz1*sinX;
      let nz2 = ny*sinX + nz1*cosX;
      const light = Math.max(0.15, Math.min(1, 0.3 + 0.7 * Math.abs(nz2)));
      
      ctx.beginPath();
      ctx.moveTo(pv[0][0], pv[0][1]);
      ctx.lineTo(pv[1][0], pv[1][1]);
      ctx.lineTo(pv[2][0], pv[2][1]);
      ctx.closePath();
      const c = Math.floor(light * 180);
      ctx.fillStyle = `rgb(${30+c*0.6}, ${80+c*0.7}, ${130+c})`;
      ctx.fill();
    }
  }, [triangles, rotation, cw, ch]);

  const handleMouseDown = (e) => { dragging.current = true; lastPos.current = {x: e.clientX, y: e.clientY}; };
  const handleMouseMove = (e) => {
    if (!dragging.current) return;
    setRotation(r => ({
      x: r.x + (e.clientY - lastPos.current.y) * 0.01,
      y: r.y + (e.clientX - lastPos.current.x) * 0.01
    }));
    lastPos.current = {x: e.clientX, y: e.clientY};
  };
  const handleMouseUp = () => { dragging.current = false; };

  return (
    <canvas
      ref={canvasRef}
      width={cw}
      height={ch}
      style={{ width: "100%", height: ch, cursor: "grab", borderRadius: 12, background: "linear-gradient(135deg, #0a0f1a 0%, #131b2e 100%)" }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    />
  );
}


// ── Main App ──
export default function ThreeDverse() {
  const [mode, setMode] = useState("lithophane");
  const [image, setImage] = useState(null);
  const [imageData, setImageData] = useState(null);
  const [imgDims, setImgDims] = useState({ w: 0, h: 0 });
  const [preview, setPreview] = useState(null);
  const [triangles, setTriangles] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");

  // Lithophane params
  const [lithoWidth, setLithoWidth] = useState(100);
  const [lithoMaxThick, setLithoMaxThick] = useState(3);
  const [lithoMinThick, setLithoMinThick] = useState(0.5);
  const [lithoPositive, setLithoPositive] = useState(false);

  // Extrusion params
  const [extWidth, setExtWidth] = useState(80);
  const [extHeight, setExtHeight] = useState(5);
  const [extThreshold, setExtThreshold] = useState(128);
  const [extInvert, setExtInvert] = useState(false);

  const fileInputRef = useRef(null);

  const handleFile = useCallback((file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImage(url);
    setTriangles(null);
    setStatus("");
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, img.width, img.height);
      setImageData(data.data);
      setImgDims({ w: img.width, h: img.height });
    };
    img.src = url;
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) handleFile(file);
  }, [handleFile]);

  const generate = useCallback(() => {
    if (!imageData) return;
    setProcessing(true);
    setStatus("Generating 3D mesh...");
    setTimeout(() => {
      let tris;
      if (mode === "lithophane") {
        tris = generateLithophane(imageData, imgDims.w, imgDims.h, {
          maxThickness: lithoMaxThick, minThickness: lithoMinThick,
          widthMM: lithoWidth, positive: lithoPositive
        });
      } else {
        tris = generateExtrusion(imageData, imgDims.w, imgDims.h, {
          extrudeHeight: extHeight, widthMM: extWidth,
          threshold: extThreshold, invert: extInvert
        });
      }
      setTriangles(tris);
      setStatus(`Mesh ready — ${tris.length.toLocaleString()} triangles`);
      setProcessing(false);
    }, 50);
  }, [imageData, imgDims, mode, lithoWidth, lithoMaxThick, lithoMinThick, lithoPositive, extWidth, extHeight, extThreshold, extInvert]);

  const downloadSTL = useCallback(() => {
    if (!triangles) return;
    const blob = createBinarySTL(triangles);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `3dverse_${mode === "lithophane" ? "lithophane" : "extrusion"}_model.stl`;
    a.click();
    URL.revokeObjectURL(url);
  }, [triangles, mode]);

  const font = `'DM Sans', sans-serif`;
  const mono = `'JetBrains Mono', 'Fira Code', monospace`;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0e17",
      color: "#e2e8f0",
      fontFamily: font,
      padding: 0,
    }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #0f1629 0%, #1a1040 50%, #0f1629 100%)",
        borderBottom: "1px solid rgba(139,92,246,0.2)",
        padding: "20px 24px",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: "linear-gradient(135deg, #8b5cf6, #06b6d4)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18, fontWeight: 700,
            }}>◆</div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, letterSpacing: -0.5 }}>
              <span style={{ color: "#22d3ee" }}>3D</span>verse
            </h1>
          </div>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
            Photo → Print-Ready STL · Powered by 3Dverse
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 20px" }}>

        {/* Mode Toggle */}
        <div style={{
          display: "flex", gap: 4, padding: 4, borderRadius: 12,
          background: "#1e293b", marginBottom: 24, width: "fit-content",
        }}>
          {[
            { id: "lithophane", label: "◧ Lithophane", desc: "Photo relief" },
            { id: "extrude", label: "▤ Extrude", desc: "Shape cutout" },
          ].map(m => (
            <button key={m.id} onClick={() => { setMode(m.id); setTriangles(null); setStatus(""); }}
              style={{
                padding: "10px 20px", border: "none", borderRadius: 10, cursor: "pointer",
                fontFamily: font, fontSize: 14, fontWeight: 600,
                background: mode === m.id ? "linear-gradient(135deg, #8b5cf6, #6d28d9)" : "transparent",
                color: mode === m.id ? "#fff" : "#94a3b8",
                transition: "all 0.2s",
              }}>
              {m.label}
              <span style={{ display: "block", fontSize: 11, fontWeight: 400, opacity: 0.7, marginTop: 2 }}>{m.desc}</span>
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 20, alignItems: "start" }}>
          {/* Left: Upload + Preview */}
          <div>
            {/* Upload Zone */}
            {!image ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={e => e.preventDefault()}
                style={{
                  border: "2px dashed rgba(139,92,246,0.4)",
                  borderRadius: 16, padding: 60, textAlign: "center",
                  cursor: "pointer", background: "rgba(139,92,246,0.05)",
                  transition: "all 0.2s",
                }}>
                <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.6 }}>📷</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: "#c4b5fd", margin: "0 0 6px" }}>
                  Drop your image here
                </p>
                <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                  PNG, JPG, or WebP — any resolution
                </p>
              </div>
            ) : (
              <div>
                <div style={{ position: "relative", marginBottom: 16 }}>
                  <img src={image} alt="Source" style={{
                    width: "100%", maxHeight: 250, objectFit: "contain",
                    borderRadius: 12, border: "1px solid #1e293b",
                    background: "#0f172a",
                  }} />
                  <button onClick={() => { setImage(null); setImageData(null); setTriangles(null); setStatus(""); }}
                    style={{
                      position: "absolute", top: 8, right: 8,
                      background: "rgba(0,0,0,0.7)", border: "1px solid #334155",
                      color: "#fff", borderRadius: 8, padding: "4px 10px",
                      cursor: "pointer", fontSize: 12, fontFamily: font,
                    }}>✕ Remove</button>
                  <div style={{
                    position: "absolute", bottom: 8, left: 8,
                    background: "rgba(0,0,0,0.7)", borderRadius: 6,
                    padding: "3px 8px", fontSize: 11, fontFamily: mono, color: "#94a3b8",
                  }}>{imgDims.w} × {imgDims.h}px</div>
                </div>

                {/* 3D Preview */}
                {triangles && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>
                      3D Preview — drag to rotate
                    </div>
                    <Preview3D triangles={triangles} width={580} height={350} />
                  </div>
                )}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }}
              onChange={e => handleFile(e.target.files[0])} />
          </div>

          {/* Right: Controls */}
          <div style={{
            background: "#111827", borderRadius: 16,
            border: "1px solid #1e293b", padding: 20,
          }}>
            <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "#8b5cf6", margin: "0 0 16px" }}>
              {mode === "lithophane" ? "Lithophane Settings" : "Extrusion Settings"}
            </h3>

            {mode === "lithophane" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Slider label="Width (mm)" value={lithoWidth} min={30} max={200} step={5} onChange={setLithoWidth} font={font} mono={mono} />
                <Slider label="Max Thickness (mm)" value={lithoMaxThick} min={1} max={6} step={0.5} onChange={setLithoMaxThick} font={font} mono={mono} />
                <Slider label="Min Thickness (mm)" value={lithoMinThick} min={0.2} max={2} step={0.1} onChange={setLithoMinThick} font={font} mono={mono} />
                <Toggle label="Positive (raised)" checked={lithoPositive} onChange={setLithoPositive} font={font} />
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Slider label="Width (mm)" value={extWidth} min={20} max={200} step={5} onChange={setExtWidth} font={font} mono={mono} />
                <Slider label="Extrude Height (mm)" value={extHeight} min={1} max={20} step={0.5} onChange={setExtHeight} font={font} mono={mono} />
                <Slider label="Threshold" value={extThreshold} min={10} max={245} step={5} onChange={setExtThreshold} font={font} mono={mono} />
                <Toggle label="Invert (swap black/white)" checked={extInvert} onChange={setExtInvert} font={font} />
              </div>
            )}

            <div style={{ borderTop: "1px solid #1e293b", marginTop: 18, paddingTop: 18 }}>
              <button onClick={generate} disabled={!imageData || processing}
                style={{
                  width: "100%", padding: "12px 0", border: "none", borderRadius: 10,
                  fontFamily: font, fontWeight: 700, fontSize: 14, cursor: "pointer",
                  background: !imageData ? "#1e293b" : "linear-gradient(135deg, #8b5cf6, #06b6d4)",
                  color: !imageData ? "#475569" : "#fff",
                  transition: "all 0.2s",
                  opacity: processing ? 0.6 : 1,
                }}>
                {processing ? "⏳ Generating..." : "⚡ Generate 3D"}
              </button>

              {triangles && (
                <button onClick={downloadSTL}
                  style={{
                    width: "100%", padding: "12px 0", border: "1px solid #22d3ee",
                    borderRadius: 10, marginTop: 8,
                    fontFamily: font, fontWeight: 700, fontSize: 14, cursor: "pointer",
                    background: "transparent", color: "#22d3ee",
                  }}>
                  ⬇ Download STL
                </button>
              )}

              {status && (
                <div style={{
                  marginTop: 12, padding: "8px 12px", borderRadius: 8,
                  background: "rgba(34,211,238,0.08)", border: "1px solid rgba(34,211,238,0.2)",
                  fontSize: 12, fontFamily: mono, color: "#67e8f9",
                }}>{status}</div>
              )}
            </div>

            <div style={{
              marginTop: 18, padding: 12, borderRadius: 10,
              background: "rgba(139,92,246,0.06)", border: "1px solid rgba(139,92,246,0.15)",
              fontSize: 11, color: "#94a3b8", lineHeight: 1.5,
            }}>
              💡 <strong style={{ color: "#c4b5fd" }}>Tip:</strong> {mode === "lithophane"
                ? "Use high-contrast photos for best results. Print with white/translucent filament and backlight it."
                : "Works best with logos, text, and clean line art. Dark areas become raised surfaces."}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{
        borderTop: "1px solid #1e293b",
        padding: "16px 24px",
        textAlign: "center",
        marginTop: 32,
      }}>
        <p style={{ fontSize: 12, color: "#475569", margin: 0, letterSpacing: 0.5 }}>
          <span style={{ color: "#22d3ee", fontWeight: 700 }}>3D</span><span style={{ color: "#e2e8f0", fontWeight: 600 }}>verse</span>
          <span style={{ margin: "0 8px", opacity: 0.3 }}>|</span>
          Bringing ideas to life, one layer at a time
        </p>
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, font, mono }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500, fontFamily: font }}>{label}</span>
        <span style={{ fontSize: 12, color: "#22d3ee", fontFamily: mono, fontWeight: 500 }}>{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: "100%", accentColor: "#8b5cf6", height: 4 }} />
    </div>
  );
}

function Toggle({ label, checked, onChange, font }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
      <div onClick={() => onChange(!checked)} style={{
        width: 38, height: 22, borderRadius: 11, padding: 2,
        background: checked ? "#8b5cf6" : "#334155",
        transition: "all 0.2s", cursor: "pointer",
      }}>
        <div style={{
          width: 18, height: 18, borderRadius: 9, background: "#fff",
          transform: checked ? "translateX(16px)" : "translateX(0)",
          transition: "all 0.2s",
        }} />
      </div>
      <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: font }}>{label}</span>
    </label>
  );
}
