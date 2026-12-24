"use client";
// The live 3D signature object (round 3): the REAL page from the home example's handbook (the same saved picture the
// pinned scene shows), printed on a sheet that uncurls, then the red pen draws its box around the sentence. Under it
// the sentence typed out in the serif and the law's name in red. It leans toward the cursor, and as you scroll down
// to the pinned scene it turns flat and uncurls fully, so it lands as the real page (components/home/home-scroll.tsx
// moves the box; this file only turns the sheet). Loaded only by SignatureSlot (wide screens, WebGL, motion allowed).
import { ContactShadows } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/** What the sheet shows. Every field comes from the page's own data (the home example finding and its picture). */
export interface SignaturePage {
  image: string;
  width: number;
  height: number;
  boxes: readonly { x: number; y: number; w: number; h: number }[];
  quote: string;
  title: string;
  pageLabel: string;
  cite: string;
}

const PAGE_W = 1.6;
const PAGE_H = 1.86;
const SEGMENTS_X = 64;
const TEX_W = 1024;
const TEX_H = Math.round((TEX_W * PAGE_H) / PAGE_W);
/** Height of the band of the real page printed on the sheet, in texture pixels (about 40% of the sheet). */
const IMG_BAND_H = 470;
/** Seconds after the scene starts: fully open by OPEN_END; the red box draws between BOX_START and BOX_END. */
const OPEN_END = 1.2;
const BOX_START = 0.9;
const BOX_END = 1.55;
/** How far down the page (in screen heights) the sheet has turned fully flat. */
const FLAT_AT = 1;

/** The plain pages under the top one: a little lower, behind, and turned. */
const UNDER_PAGES = [
  { x: -0.035, y: -0.03, z: -0.03, rz: 0.025, color: "#f3ebe3" },
  { x: -0.07, y: -0.06, z: -0.06, rz: 0.05, color: "#e9dfd5" },
] as const;

const clamp01 = (t: number) => Math.min(Math.max(t, 0), 1);
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

function quoteFont(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-quote").trim();
  return v || "Georgia, serif";
}
function uiFont(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-ui").trim();
  return v || "system-ui, sans-serif";
}

/** Break `text` into lines no wider than `max` px; at most `limit` lines, the last one ending in "…" if cut. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number, limit: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
      if (lines.length === limit) break;
    } else {
      line = next;
    }
  }
  if (lines.length < limit && line) lines.push(line);
  else if (lines.length === limit) lines[limit - 1] = `${lines[limit - 1].replace(/[.,;:]?$/, "")}…`;
  return lines;
}

/** Paint the sheet: header, the real picture, the red box (drawn `box` of the way, 0..1), the typed sentence, the law. */
function paint(g: CanvasRenderingContext2D, page: SignaturePage, img: HTMLImageElement | null, box: number) {
  const paper = g.createLinearGradient(0, 0, TEX_W, TEX_H);
  paper.addColorStop(0, "#ffffff");
  paper.addColorStop(1, "#f7f1ec");
  g.fillStyle = paper;
  g.fillRect(0, 0, TEX_W, TEX_H);

  const ui = uiFont();
  g.textBaseline = "alphabetic";
  g.fillStyle = "#4a5361";
  g.font = `500 30px ${ui}`;
  g.fillText(wrap(g, page.title, 640, 1)[0] ?? "", 64, 92);
  g.fillStyle = "#121821";
  g.font = `700 30px ${ui}`;
  const label = page.pageLabel;
  g.fillText(label, TEX_W - 64 - g.measureText(label).width, 92);

  // The school's real page, cropped around the marked sentence so its print is big enough to read on the sheet.
  const drawW = TEX_W - 96;
  const imgH = IMG_BAND_H;
  const ix = 48;
  const iy = 132;
  const first = page.boxes[0];
  const scale = Math.max(drawW / page.width, imgH / page.height);
  const srcW = drawW / scale;
  const srcH = imgH / scale;
  const centerX = first ? (first.x + first.w / 2) * page.width : page.width / 2;
  const centerY = first ? (first.y + first.h / 2) * page.height : page.height / 2;
  const sx = Math.min(Math.max(centerX - srcW / 2, 0), page.width - srcW);
  const sy = Math.min(Math.max(centerY - srcH / 2, 0), page.height - srcH);
  g.save();
  g.beginPath();
  g.rect(ix, iy, drawW, imgH);
  g.clip();
  if (img) {
    // The picture's real pixels may differ from the page's stated size; crop in its own pixels.
    const k = img.naturalWidth / page.width;
    g.filter = "contrast(1.35)";
    g.drawImage(img, sx * k, sy * k, srcW * k, srcH * k, ix, iy, drawW, imgH);
    g.filter = "none";
  }

  // The red pen: a faint wash and a box around the sentence, drawn left to right.
  if (box > 0) {
    for (const b of page.boxes) {
      const x = ix + (b.x * page.width - sx) * scale;
      const y = iy + (b.y * page.height - sy) * scale;
      const w = b.w * page.width * scale * box;
      const h = b.h * page.height * scale;
      g.save();
      g.globalCompositeOperation = "multiply";
      g.fillStyle = "rgba(253, 222, 216, 0.85)";
      g.fillRect(x, y, w, h);
      g.restore();
      g.strokeStyle = "#c8211b";
      g.lineWidth = 5;
      g.strokeRect(x - 3, y - 3, w + 6, h + 6);
    }
  }
  g.restore();

  // The sentence typed out in the serif, with the red bracket and the law's name beside it.
  const qy = iy + imgH + 100;
  g.fillStyle = "#121821";
  g.font = `400 44px ${quoteFont()}`;
  const lines = wrap(g, page.quote, 690, 5);
  lines.forEach((line, i) => g.fillText(line, 72, qy + i * 62));
  const bottom = qy + (lines.length - 1) * 62 + 14;
  g.strokeStyle = "#c8211b";
  g.lineWidth = 6;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(790, qy - 40);
  g.lineTo(806, qy - 40);
  g.lineTo(806, bottom);
  g.lineTo(790, bottom);
  g.stroke();
  g.fillStyle = "#c8211b";
  g.font = `700 32px ${ui}`;
  wrap(g, page.cite, 170, 4).forEach((line, i) => g.fillText(line, 830, qy - 4 + i * 40));
}

function usePageTexture(page: SignaturePage) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = TEX_W;
    c.height = TEX_H;
    return c;
  }, []);
  const texture = useMemo(() => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [canvas]);
  const img = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = new Image();
    el.decoding = "async";
    el.onload = () => {
      img.current = el;
      setLoaded(true);
    };
    el.onerror = () => setLoaded(true);
    el.src = page.image;
    return () => {
      el.onload = null;
      el.onerror = null;
    };
  }, [page.image]);

  // three.js textures are mutable by design: repainting the canvas and flagging the texture is how it updates.
  /* eslint-disable react-hooks/immutability */
  const draw = useMemo(
    () => (box: number) => {
      const g = canvas.getContext("2d");
      if (!g) return;
      paint(g, page, img.current, box);
      texture.needsUpdate = true;
    },
    [canvas, page, texture],
  );
  /* eslint-enable react-hooks/immutability */

  useEffect(() => () => texture.dispose(), [texture]);
  return { texture, draw, loaded };
}

/** Roll the right side of a flat page around a cylinder of radius `r`, starting `roll` units from the right edge. */
function bendPage(geo: THREE.PlaneGeometry, flat: Float32Array, roll: number, r: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const x0 = PAGE_W / 2 - roll;
  for (let i = 0; i < pos.count; i++) {
    const x = flat[i * 3];
    const y = flat[i * 3 + 1];
    if (x <= x0) {
      pos.setXYZ(i, x, y, 0);
    } else {
      const a = (x - x0) / r;
      pos.setXYZ(i, x0 + r * Math.sin(a), y, r * (1 - Math.cos(a)));
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function HandbookSheet({ page, onShown }: { page: SignaturePage; onShown: () => void }) {
  const group = useRef<THREE.Group>(null);
  const { texture, draw, loaded } = usePageTexture(page);
  const geo = useMemo(() => new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEGMENTS_X, 1), []);
  const flat = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  const start = useRef<number | null>(null);
  const boxDrawn = useRef(-1);
  const scroll = useRef(0);
  const shown = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      scroll.current = Math.min(window.scrollY / window.innerHeight, 1.5);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    if (!loaded) return;
    const now = state.clock.elapsedTime;
    if (start.current === null) {
      start.current = now;
      draw(0);
      boxDrawn.current = 0;
    }
    if (!shown.current) {
      shown.current = true;
      onShown();
    }
    const t = now - start.current;
    const box = easeOut((t - BOX_START) / (BOX_END - BOX_START));
    if (box !== boxDrawn.current && boxDrawn.current < 1) {
      draw(box);
      boxDrawn.current = box;
    }
    // Scrolling toward the pinned scene turns the sheet flat and opens the curl all the way.
    const flatness = easeOut(scroll.current / FLAT_AT);
    const open = easeOut(t / OPEN_END);
    const breathe = Math.sin(now * 0.9) * 0.025 * (1 - flatness);
    const roll = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.25, 0.34, open), 0.02, flatness) + breathe;
    bendPage(geo, flat, roll, THREE.MathUtils.lerp(0.2, 0.42, open));
    const g = group.current;
    if (g) {
      const lean = 1 - flatness;
      const targetY = (state.pointer.x * 0.32 - 0.34) * lean;
      const targetX = (-state.pointer.y * 0.18 + 0.1) * lean;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, 3, delta);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 3, delta);
      g.rotation.z = (-0.1 + Math.sin(now * 0.5) * 0.03) * lean;
      g.position.y = Math.sin(now * 0.7) * 0.05 * lean;
    }
  });

  return (
    <group ref={group}>
      {/* Two plain pages under the top one, so it reads as a handbook with a thickness, not a single card. */}
      {UNDER_PAGES.map((u) => (
        <mesh key={u.z} position={[u.x, u.y, u.z]} rotation={[0, 0, u.rz]}>
          <planeGeometry args={[PAGE_W, PAGE_H]} />
          <meshStandardMaterial color={u.color} roughness={0.85} />
        </mesh>
      ))}
      <mesh geometry={geo}>
        <meshPhysicalMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.18}
          side={THREE.DoubleSide}
          roughness={0.6}
          sheen={0.7}
          sheenColor="#ffb39c"
          sheenRoughness={0.6}
          clearcoat={0.12}
        />
      </mesh>
    </group>
  );
}

export function PageScene({ page, onReady }: { page: SignaturePage; onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  // Stop drawing frames while the sheet is off screen or handed over (its box is hidden by the scroll scene).
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let onScreen = true;
    let frame = 0;
    const host = el.closest<HTMLElement>("[data-testid=signature-object]");
    const update = () => {
      frame = 0;
      const hidden = host ? getComputedStyle(host).visibility === "hidden" : false;
      setVisible(onScreen && !hidden);
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    io.observe(el);
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
      <Canvas
        flat
        dpr={[1, 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0, 3.7], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      >
        <ambientLight intensity={0.75} color="#fff4ec" />
        {/* A key light from the upper left, so the curl has a lit side and a shaded side. */}
        <directionalLight position={[-3, 2.5, 3.5]} intensity={2.1} color="#ffffff" />
        <pointLight position={[-2.4, 1.2, -1.6]} intensity={9} distance={8} color="#ff6a4d" />
        <pointLight position={[2.6, -1.4, -1.2]} intensity={6} distance={8} color="#ff9c82" />
        <HandbookSheet page={page} onShown={onReady} />
        <ContactShadows position={[0, -1.15, -0.4]} opacity={0.42} scale={3.6} blur={2.6} far={1.6} color="#7a2416" resolution={256} />
      </Canvas>
    </div>
  );
}
