import { useEffect, useRef, useState } from 'react';
import { Box, CircleHelp, Focus, Grid3X3, Orbit, ScanLine } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { cloudName, createCloud } from './cloud';

type Props = { visible: boolean; grid: boolean; axes: boolean; size: number; onGrid: () => void };
const home = new THREE.Vector3(7.0, 5.45, 8.65);
const target = new THREE.Vector3(0, 0.62, 0);
const directions = [
  { name: 'X', vector: new THREE.Vector3(1, 0, 0), color: '#f47785' },
  { name: 'Y', vector: new THREE.Vector3(0, 1, 0), color: '#64d8a1' },
  { name: 'Z', vector: new THREE.Vector3(0, 0, 1), color: '#7e9cff' },
];

export function Viewport({ visible, grid, axes, size, onGrid }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const gizmo = useRef<HTMLDivElement>(null);
  const update = useRef<(visible: boolean, grid: boolean, axes: boolean, size: number) => void>(() => {});
  const reset = useRef<() => void>(() => {});
  const [help, setHelp] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = mount.current!;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    camera.position.copy(home);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError('WebGL is unavailable. Enable hardware acceleration to view the sample cloud.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    node.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.minDistance = 2;
    controls.maxDistance = 44;
    controls.update();
    const plane = new THREE.GridHelper(36, 48, 0x343a54, 0x242d45);
    plane.material.transparent = true;
    plane.material.opacity = 0.64;
    scene.add(plane);
    const origin = new THREE.AxesHelper(1.12);
    origin.position.set(-4.4, 0.025, 2.65);
    scene.add(origin);
    const { positions, colors } = createCloud();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.029, vertexColors: true });
    const sample = new THREE.Points(geometry, material);
    scene.add(sample);
    let needsRender = true;
    controls.addEventListener('change', () => { needsRender = true; });

    update.current = (show, showGrid, showAxes, pointSize) => {
      sample.visible = show;
      plane.visible = showGrid;
      origin.visible = showAxes;
      material.size = pointSize * 0.0125;
      needsRender = true;
    };
    reset.current = () => {
      camera.position.copy(home);
      controls.target.copy(target);
      controls.update();
      needsRender = true;
    };
    const measure = new ResizeObserver(() => {
      if (node.clientWidth === 0 || node.clientHeight === 0) return;
      camera.aspect = node.clientWidth / node.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(node.clientWidth, node.clientHeight);
      needsRender = true;
    });
    measure.observe(node);
    renderer.setAnimationLoop(() => {
      const moved = controls.update();
      if ((!moved && !needsRender) || node.clientWidth === 0) return;
      needsRender = false;
      renderer.render(scene, camera);
      const orientation = camera.quaternion.clone().invert();
      directions.forEach(({ vector }, index) => {
        const item = gizmo.current?.children.item(index) as HTMLElement | null;
        if (!item) return;
        const point = vector.clone().applyQuaternion(orientation);
        item.style.transform = 'translate(' + (29 + point.x * 19) + 'px,' + (29 - point.y * 19) + 'px)';
        item.style.zIndex = String(Math.round(point.z * 10 + 11));
      });
    });

    return () => {
      measure.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      geometry.dispose();
      material.dispose();
      plane.dispose();
      origin.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  useEffect(() => update.current(visible, grid, axes, size), [visible, grid, axes, size]);

  return <div className="viewport" aria-label="Interactive 3D viewport">
    <div className="viewport-canvas" ref={mount} />
    <div className="view-label"><Box size={14} /> Perspective</div>
    {visible && <div className="sample-tag"><span /> SAMPLE POINT CLOUD</div>}
    {error && <p className="viewport-error">{error}</p>}
    <div className="view-tools">
      <button title="Reset camera" aria-label="Reset camera" onClick={() => reset.current()}><Focus size={17} /></button>
      <button title="Toggle grid" aria-label="Toggle grid" aria-pressed={grid} onClick={onGrid}><Grid3X3 size={17} /></button>
      <button title="Camera controls" aria-label="Camera controls" aria-expanded={help} onClick={() => setHelp(!help)}><CircleHelp size={17} /></button>
    </div>
    {help && <div className="view-help">Left drag to orbit<br />Right drag to pan<br />Scroll to zoom</div>}
    {axes && <div className="gizmo" ref={gizmo} aria-label="XYZ orientation">
      {directions.map(axis => <span key={axis.name} style={{ color: axis.color }}>{axis.name}</span>)}
    </div>}
    <div className="orbit-hint"><Orbit size={14} /> Drag to orbit <i /> Scroll to zoom <i /> Right drag to pan</div>
    {visible && <div className="view-caption"><ScanLine size={13} /> {cloudName} <span>·</span> Synthetic sample</div>}
  </div>;
}
