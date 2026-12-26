import "./mapView.css";
import { autoIcon } from "./midnight";

export function mapView(
  canvas: HTMLCanvasElement,
  locate: () => [number, number],
  paint: () => void,
) {
  const cx = canvas.width / 2,
    cy = canvas.height / 2;
  let x = cx,
    y = cy,
    zoom = 1;
  const controls = document.createElement("div");
  controls.id = "mapTools";
  controls.hidden = true;
  controls.innerHTML = `<div class="mapCity"><canvas width="72" height="60"></canvas><b></b></div>
  <button id="mapBack">Back　M</button>
  <div class="mapTrip"><i></i><div><strong></strong><span></span></div></div>
  <div class="mapActions"><button id="mapLocate">◎ My location</button><button id="mapAll">All cities</button></div>
  <div class="mapZoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button></div>`;
  canvas.after(controls);
  const [back, home, all, plus, minus] = controls.querySelectorAll("button");
  back.onclick = () => document.getElementById("regionMap")?.click();
  autoIcon(controls.querySelector("canvas")!.getContext("2d")!, 36, 30, 38);
  function resize() {
    const ratio = canvas.clientWidth / (canvas.clientHeight || 1) || cx / cy;
    const w = controls.hidden ? 1512 : Math.round(Math.max(1512, 972 * ratio));
    const h = controls.hidden ? 972 : Math.round(Math.max(972, 1512 / ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  const observer = new ResizeObserver(() => {
    if (!controls.hidden && canvas.isConnected) {
      resize();
      paint();
    }
  });
  function reset(local: boolean) {
    zoom = local ? 3.2 : 1;
    [x, y] = local ? locate() : [cx, cy];
  }
  function constrain(value: number, half: number) {
    const limit = Math.min(half, (zoom - 1) * half);
    return Math.max(half - limit, Math.min(half + limit, value));
  }
  function update() {
    x = constrain(x, cx);
    y = constrain(y, cy);
    paint();
  }
  function scale(factor: number, u = 0, v = 0) {
    const next = Math.min(7, Math.max(1, zoom * factor));
    x += u * (1 / zoom - 1 / next);
    y += v * (1 / zoom - 1 / next);
    zoom = next;
    update();
  }
  home.onclick = () => {
    reset(true);
    paint();
  };
  all.onclick = () => {
    reset(false);
    paint();
  };
  minus.onclick = () => scale(1 / 1.4);
  plus.onclick = () => scale(1.4);
  function point(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * canvas.width) / rect.width - canvas.width / 2,
      ((e.clientY - rect.top) * canvas.height) / rect.height -
        canvas.height / 2,
    ];
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (controls.hidden) return;
      e.preventDefault();
      const [u, v] = point(e);
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.height : 1);
      scale(Math.exp(-Math.max(-300, Math.min(300, delta)) * 0.002), u, v);
    },
    { passive: false },
  );
  let lastX = 0,
    lastY = 0;
  canvas.onpointerdown = (e) => {
    if (controls.hidden || e.button !== 0 || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    [lastX, lastY] = point(e);
  };
  canvas.onpointermove = (e) => {
    if (controls.hidden || !canvas.hasPointerCapture(e.pointerId)) return;
    const [u, v] = point(e);
    x += (lastX - u) / zoom;
    y += (lastY - v) / zoom;
    lastX = u;
    lastY = v;
    update();
  };
  return {
    open(active: boolean) {
      controls.hidden = !active;
      if (active) observer.observe(canvas);
      else observer.disconnect();
      resize();
      reset(active);
    },
    transform(c: CanvasRenderingContext2D) {
      minus.disabled = zoom === 1;
      plus.disabled = zoom === 7;
      c.translate(canvas.width / 2, canvas.height / 2);
      c.scale(zoom, zoom);
      c.translate(-x, -y);
      return zoom;
    },
    info(city: string, title: string, detail: string, trip: boolean) {
      controls.querySelector("b")!.textContent = city;
      controls.querySelector("strong")!.textContent = title;
      controls.querySelector("span")!.textContent = detail;
      controls.classList.toggle("onTrip", trip);
    },
    marker(c: CanvasRenderingContext2D, yaw: number) {
      const [u, v] = locate();
      autoIcon(
        c,
        canvas.width / 2 + (u - x) * zoom,
        canvas.height / 2 + (v - y) * zoom,
        zoom === 1 ? 23 : 35,
        Math.atan2(46 * Math.sin(yaw), 62 * Math.cos(yaw)),
      );
    },
  };
}
