import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";
export function mount(
  el: HTMLElement,
  canvas: HTMLCanvasElement,
  show: (b: boolean) => void,
) {
  const layer = el.querySelector(".model")!,
    small = innerWidth < 700;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  layer.append(canvas);
  const gl = r.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const lite =
    small ||
    !!(
      info &&
      /swiftshader|llvmpipe|software/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    );
  r.setPixelRatio(Math.min(devicePixelRatio, lite ? 0.85 : 1.4));
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(small ? 43 : 38, 1, 0.1, 40);
  cam.position.set(0, 0, 8);
  const pm = new T.PMREMGenerator(r),
    room = new RoomEnvironment(),
    map = lite ? null : pm.fromScene(room);
  if (map) scene.environment = map.texture;
  else {
    scene.add(new T.HemisphereLight(0xfffef4, 0x709283, 1.85));
    const rim = new T.DirectionalLight(0xabcfc9, 1.5);
    rim.position.set(2, 4, -4);
    scene.add(rim);
  }
  const key = new T.DirectionalLight(0xfff7dc, 2.1);
  key.position.set(-4, 5, 4);
  scene.add(key);
  const ceramic = (color: number) =>
    new T.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.28 });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x92d4be,
    transmission: lite ? 0 : 0.5,
    opacity: lite ? 0.87 : 1,
    thickness: 0.7,
    roughness: 0.11,
    transparent: true,
  });
  const steel = new T.MeshStandardMaterial({
    color: 0xd9c59e,
    metalness: 0.9,
    roughness: 0.22,
  });
  function arc(from: number, to: number, color: number) {
    const s = new T.Shape();
    s.absarc(0, 0, 2.04, from, to, false);
    s.absarc(
      1.55 * Math.cos(to),
      1.55 * Math.sin(to),
      0.49,
      to,
      to + Math.PI,
      false,
    );
    s.absarc(0, 0, 1.06, to, from, true);
    s.absarc(
      1.55 * Math.cos(from),
      1.55 * Math.sin(from),
      0.49,
      from + Math.PI,
      from + 2 * Math.PI,
      false,
    );
    const g = new T.ExtrudeGeometry(s, {
      depth: 0.65,
      bevelThickness: 0.14,
      bevelSize: 0.13,
      bevelSegments: 6,
      curveSegments: small ? 18 : 36,
    });
    g.translate(0, 0, -0.325);
    const m = new T.Mesh(g, ceramic(color));
    scene.add(m);
    return m;
  }
  const upper = arc(0.7, Math.PI - 0.37, 0xfff8e8),
    lower = arc(Math.PI + 0.38, 5.58, 0xa9c4af);
  function block(
    w: number,
    h: number,
    d: number,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const b = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.1), m);
    b.position.set(x, y, z);
    return b;
  }
  const cross = new T.Group();
  cross.add(block(0.47, 1.47, 0.55, glass), block(1.47, 0.47, 0.54, glass));
  scene.add(cross);
  const calendar = new T.Group();
  scene.add(calendar);
  calendar.add(
    block(3.25, 2.6, 0.22, glass),
    block(2.92, 0.025, 0.03, steel, 0, 0.65, 0.13),
  );
  for (const x of [-0.94, 0.94])
    calendar.add(block(0.13, 0.55, 0.25, steel, x, 1.19, 0.1));
  for (let i = 0; i < 14; i++)
    calendar.add(
      block(
        0.19,
        0.17,
        0.04,
        i === 4 ? steel : ceramic(0xf6f7f4),
        (i % 7) * 0.41 - 1.23,
        0.35 - Math.floor(i / 7) * 0.35,
        0.13,
      ),
    );
  const pos = { p: 0 },
    tl = gsap
      .timeline({ paused: true })
      .to(upper.position, { x: -1.55, y: 0.52, duration: 1 }, 0)
      .to(lower.position, { x: 1.65, y: -0.48, duration: 1 }, 0)
      .to(upper.rotation, { y: -1, z: 0.38, duration: 1 }, 0)
      .to(lower.rotation, { y: 1, z: -0.55, duration: 1 }, 0)
      .fromTo(
        calendar.scale,
        { x: 0.05, y: 0.05, z: 0.05 },
        { x: 1, y: 1, z: 1, duration: 0.85 },
        0.15,
      )
      .fromTo(calendar.rotation, { y: -1.6 }, { y: 0, duration: 1 }, 0);
  function draw() {
    if (document.hidden || el.getBoundingClientRect().bottom < 0) return;
    const p = pos.p;
    tl.progress(p);
    cross.position.set(1.1, 0, 0.16);
    cross.scale.setScalar(1 - p);
    calendar.position.z = 1;
    el.style.setProperty("--reveal", String(Math.min(1, p * 3.5)));
    show(p > 0.81);
    if (p > 0) r.render(scene, cam);
  }
  function scroll() {
    if (el.getBoundingClientRect().bottom < 0) return;
    gsap.to(pos, {
      p: Math.min(1, Math.max(0, scrollY / Math.min(240, innerHeight * 0.3))),
      duration: lite ? 0.23 : 0.35,
      overwrite: true,
      onUpdate: draw,
    });
  }
  function resize() {
    cam.aspect = el.clientWidth / el.clientHeight;
    cam.updateProjectionMatrix();
    r.setSize(el.clientWidth, el.clientHeight);
    scroll();
  }
  resize();
  window.addEventListener("scroll", scroll, { passive: true });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", draw);
  return () => {
    window.removeEventListener("scroll", scroll);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", draw);
    gsap.killTweensOf(pos);
    tl.kill();
    canvas.remove();
    scene.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    room.dispose();
    map?.dispose();
    pm.dispose();
    r.dispose();
  };
}
