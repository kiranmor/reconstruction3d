import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Aperture, ArrowDownToLine, Box, ChevronDown, ChevronRight, CircleDot, Crosshair, Eye, EyeOff, FilePlus2, FolderOpen, Grid3X3, Image as ImageIcon, Images, Layers3, MousePointer2, Plus, RotateCcw, ScanLine, SlidersHorizontal, Trash2, UploadCloud, X } from 'lucide-react';
import { Viewport } from './Viewport';
import { cloudCount, cloudName } from './cloud';
import { importImage, processImage } from './images';
import { newProject, parseProject, saveProject, type Picture } from './project';

type Selection = 'sample' | 'project' | 'images' | 'image';
const message = (error: unknown) => error instanceof Error ? error.message : String(error);
const number = (value: number) => value.toLocaleString('en-US');
const fileSize = (bytes: number) => bytes < 1024 ? bytes + ' B'
  : bytes < 1024 ** 2 ? (bytes / 1024).toFixed(1) + ' KB' : (bytes / 1024 ** 2).toFixed(1) + ' MB';
const display = (picture: Picture) => picture.processed ?? { url: picture.original, width: picture.width, height: picture.height };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="property-section"><h3>{title}</h3>{children}</section>;
}

export function App() {
  const [project, setProject] = useState(newProject);
  const [selection, setSelection] = useState<Selection>('sample');
  const [activeId, setActiveId] = useState('');
  const [mode, setMode] = useState<'scene' | 'image'>('scene');
  const [visible, setVisible] = useState(true);
  const [grid, setGrid] = useState(true);
  const [axes, setAxes] = useState(true);
  const [pointSize, setPointSize] = useState(2.2);
  const [edge, setEdge] = useState('1024');
  const [overlay, setOverlay] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState({ text: '', error: false });
  const [dialog, setDialog] = useState<'new' | 'rename' | null>(null);
  const [draft, setDraft] = useState('');
  const photos = useRef<HTMLInputElement>(null);
  const projects = useRef<HTMLInputElement>(null);
  const working = useRef(false);
  const active = project.images.find(image => image.id === activeId);
  const notify = (text: string, error = false) => setNotice({ text, error });

  function selectImage(image: Picture) {
    setActiveId(image.id);
    setSelection('image');
    setMode('image');
    setOverlay(true);
  }

  function select(next: Selection) {
    setSelection(next);
    if (next !== 'image') setMode('scene');
  }

  async function run(work: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try { await work(); } catch (error) { notify(message(error), true); }
    finally { working.current = false; setBusy(false); }
  }

  function resetWorkspace() {
    setActiveId('');
    setSelection('sample');
    setMode('scene');
    setDirty(false);
  }

  function openDialog(type: 'new' | 'rename') {
    if (type === 'new' && dirty && !window.confirm('Create a new project and discard unsaved changes?')) return;
    setDraft(type === 'rename' ? project.name : '');
    setDialog(type);
  }

  function submitName(event: FormEvent) {
    event.preventDefault();
    const name = draft.trim();
    if (dialog === 'rename' && !name) return;
    if (dialog === 'new') {
      setProject(newProject(name || undefined));
      resetWorkspace();
      notify('New project created.');
    } else {
      setProject(previous => ({ ...previous, name }));
      setDirty(true);
    }
    setDialog(null);
  }

  function chooseProject() {
    if (dirty && !window.confirm('Open a project and discard unsaved changes?')) return;
    projects.current?.click();
  }

  function openFile(file: File) {
    void run(async () => {
      const loaded = parseProject(await file.text());
      setProject(loaded);
      resetWorkspace();
      notify('Opened ' + loaded.name + '.');
    });
  }

  function addFiles(files: File[]) {
    if (!files.length) return;
    void run(async () => {
      const added: Picture[] = [];
      const rejected: string[] = [];
      for (const file of files) {
        try { added.push(await importImage(file)); }
        catch (error) { rejected.push(file.name + ': ' + message(error)); }
      }
      if (added.length) {
        setProject(previous => ({ ...previous, images: [...previous.images, ...added] }));
        selectImage(added[0]);
        setDirty(true);
      }
      const imported = added.length ? 'Imported ' + added.length + (added.length === 1 ? ' image.' : ' images.') : '';
      notify([imported, ...rejected].filter(Boolean).join(' '), rejected.length > 0);
    });
  }

  function replace(image: Picture) {
    setProject(previous => ({ ...previous, images: previous.images.map(item => item.id === image.id ? image : item) }));
    setDirty(true);
  }

  function remove(image: Picture) {
    const rest = project.images.filter(item => item.id !== image.id);
    setProject(previous => ({ ...previous, images: rest }));
    if (activeId === image.id) {
      if (rest.length) selectImage(rest[0]);
      else { setActiveId(''); select('sample'); }
    }
    setDirty(true);
    notify('Removed ' + image.name + '.');
  }

  function process(operation: 'resize' | 'grayscale' | 'corners') {
    if (!active) return;
    const limit = Number(edge);
    if (operation === 'resize' && (!Number.isInteger(limit) || limit < 1 || limit > 4096)) {
      return notify('Enter a maximum edge from 1 to 4096 pixels.', true);
    }
    void run(async () => {
      const updated = await processImage(active, operation, limit);
      replace(updated);
      setOverlay(true);
      setMode('image');
      notify(operation === 'corners' ? number(updated.points?.length ?? 0) + ' feature points detected.' : 'Preview updated.');
    });
  }

  const preview = active && display(active);
  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Aperture size={23} /></div><div>Parallax<span> Studio</span><small>3D RECONSTRUCTION WORKSPACE</small></div></div>
      <div className="top-actions">
        <button disabled={busy} onClick={() => openDialog('new')}><FilePlus2 size={16} /> New <span className="wide-label">project</span></button>
        <button disabled={busy} onClick={chooseProject}><FolderOpen size={17} /> Open</button>
        <button className="primary" disabled={busy} onClick={() => {
          try { saveProject(project); setDirty(false); notify('Project download started.'); }
          catch (error) { notify(message(error), true); }
        }}><ArrowDownToLine size={16} /> Save <span className="wide-label">project</span></button>
      </div>
    </header>

    <div className="workspace-bar">
      <div className="breadcrumbs"><Layers3 size={16} /> <span>Workspace</span><ChevronRight size={14} /><b>{project.name}</b>{dirty && <span title="Unsaved changes" className="unsaved" />}</div>
      <span className="local"><i /> LOCAL WORKSPACE</span>
    </div>

    <main className="workspace">
      <aside className="explorer panel">
        <div className="panel-heading"><Layers3 size={16} /> Project explorer <button className="icon" title="Import images" aria-label="Import images" disabled={busy} onClick={() => photos.current?.click()}><Plus size={18} /></button></div>
        <div className="tree">
          <div className="tree-label">PROJECT</div>
          <button className={'tree-row ' + (selection === 'project' ? 'selected' : '')} onClick={() => select('project')}><ChevronDown size={13} /><FolderOpen size={17} /><strong>{project.name}</strong></button>
          <button className={'tree-row inset ' + (selection === 'images' ? 'selected' : '')} onClick={() => select('images')}><Images size={16} /><span>Source images</span><small>{project.images.length}</small></button>
          {project.images.map(image => <button key={image.id} className={'tree-row leaf ' + (selection === 'image' && activeId === image.id ? 'selected' : '')} title={image.name} onClick={() => selectImage(image)}><ImageIcon size={14} /><span>{image.name}</span></button>)}
          <div className="tree-label divider">SCENE</div>
          <button className={'tree-row sample-row ' + (selection === 'sample' ? 'selected' : '')} onClick={() => select('sample')}><Box size={17} /><span>{cloudName}</span><small>Sample</small></button>
        </div>
        <div className="explorer-footer"><ScanLine size={15} /><div><strong>Parallax Studio</strong><small>Foundation build · v0.1</small></div></div>
      </aside>

      <section className="center">
        <div className="viewer panel">
          <div className="tabs">
            <button className={mode === 'scene' ? 'tab active' : 'tab'} onClick={() => select('sample')}><Box size={16} /> 3D Viewport</button>
            <button className={mode === 'image' ? 'tab active' : 'tab'} disabled={!active} onClick={() => active && selectImage(active)}><ImageIcon size={16} /> Image Preview</button>
            <span><MousePointer2 size={14} /> {mode === 'scene' ? 'Orbit mode' : 'Image mode'}</span>
          </div>
          <div className="viewer-body">
            <div className="viewport-wrap" hidden={mode !== 'scene'}><Viewport visible={visible} axes={axes} grid={grid} size={pointSize} onGrid={() => setGrid(!grid)} /></div>
            {mode === 'image' && active && preview && <div className="photo-view">
              <div className="photo-title">{active.name} <span>{active.processed ? 'Processed preview' : 'Original image'}</span></div>
              <div className="photo-stage"><div className="photo-fit" style={{ aspectRatio: preview.width / preview.height, '--ratio': preview.width / preview.height } as React.CSSProperties}>
                <img src={preview.url} alt={active.name} />
                {overlay && active.points?.map(([x, y], i) => <i className="feature" key={i} style={{ left: (x + 0.5) / preview.width * 100 + '%', top: (y + 0.5) / preview.height * 100 + '%' }} />)}
              </div></div>
            </div>}
          </div>
        </div>

        <section className="gallery panel" aria-label="Image gallery"
          onDragOver={event => { event.preventDefault(); if (!busy && event.dataTransfer.types.includes('Files')) setDragging(true); }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
          onDrop={event => { event.preventDefault(); setDragging(false); addFiles(Array.from(event.dataTransfer.files)); }}>
          <div className="panel-heading"><Images size={16} /> Image gallery <span className="count">{project.images.length}</span>
            <button className="small-button" disabled={busy} onClick={() => photos.current?.click()}><Plus size={15} /> Add images</button>
          </div>
          <div className={'gallery-content ' + (dragging ? 'dragging' : '')}>
            {project.images.length ? <>
              {project.images.map(image => <div className={'thumb ' + (activeId === image.id ? 'chosen' : '')} key={image.id}>
                <button className="thumb-image" title={image.name} onClick={() => selectImage(image)}><img src={display(image).url} alt="" /><span>{image.name}</span></button>
                <button className="thumb-remove" title={'Remove ' + image.name} aria-label={'Remove ' + image.name} disabled={busy} onClick={() => remove(image)}><X size={13} /></button>
              </div>)}
            </> : <button className="dropzone" disabled={busy} onClick={() => photos.current?.click()}>
              <span className="upload-icon"><UploadCloud size={20} /></span>
              <span><strong>{dragging ? 'Drop images to import' : 'Drop images here, or browse files'}</strong><small>JPEG, PNG, and WebP</small></span>
            </button>}
          </div>
        </section>
      </section>

      <aside className="properties panel">
        <div className="panel-heading"><SlidersHorizontal size={16} /> Properties</div>
        {selection === 'sample' && <>
          <div className="object-title"><div className="object-icon"><Box size={20} /></div><div><b>{cloudName}</b><small>Sample point cloud</small></div></div>
          <Section title="Geometry"><dl><dt>Type</dt><dd>Point cloud</dd><dt>Points</dt><dd>{number(cloudCount)}</dd><dt>Source</dt><dd>Synthetic sample</dd></dl></Section>
          <Section title="Display">
            <label className="toggle-row"><span><Eye size={15} /> Show sample</span><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} /><i /></label>
            <label className="toggle-row"><span><Grid3X3 size={15} /> Show grid</span><input type="checkbox" checked={grid} onChange={e => setGrid(e.target.checked)} /><i /></label>
            <label className="toggle-row"><span><Crosshair size={15} /> Show axes</span><input type="checkbox" checked={axes} onChange={e => setAxes(e.target.checked)} /><i /></label>
            <label className="point-size"><span>Point size <output>{pointSize.toFixed(1)}</output></span><input type="range" min="0.5" max="5" step="0.1" value={pointSize} onChange={e => setPointSize(Number(e.target.value))} /></label>
          </Section>
          <div className="sample-note"><CircleDot size={15} /><p>This synthetic cloud is included to demonstrate the viewport.</p></div>
        </>}
        {selection === 'project' && <Section title="Project"><dl><dt>Name</dt><dd>{project.name}</dd><dt>Images</dt><dd>{project.images.length}</dd></dl><button className="control" disabled={busy} onClick={() => openDialog('rename')}>Rename project</button></Section>}
        {selection === 'images' && <Section title="Source images"><dl><dt>Imported</dt><dd>{project.images.length}</dd></dl><button className="control" disabled={busy} onClick={() => photos.current?.click()}><Plus size={15} /> Add images</button></Section>}
        {selection === 'image' && active && preview && <>
          <div className="object-title"><div className="object-icon"><ImageIcon size={20} /></div><div><b title={active.name}>{active.name}</b><small>Source image</small></div></div>
          <Section title="Image metadata"><dl>
            <dt>Original size</dt><dd>{number(active.width)} × {number(active.height)}</dd>
            <dt>Format</dt><dd>{active.type.split('/')[1].toUpperCase()}</dd>
            <dt>File size</dt><dd>{fileSize(active.bytes)}</dd>
            <dt>Modified</dt><dd>{new Date(active.modified).toLocaleDateString()}</dd>
            {active.processed && <><dt>Preview size</dt><dd>{number(preview.width)} × {number(preview.height)}</dd></>}
          </dl></Section>
          <Section title="Preprocessing">
            <label className="resize-label">Maximum edge (px)<input aria-label="Maximum edge in pixels" type="number" min="1" max="4096" value={edge} onChange={e => setEdge(e.target.value)} /></label>
            <div className="control-row"><button className="control" disabled={busy} onClick={() => process('resize')}>Resize</button><button className="control" disabled={busy} onClick={() => process('grayscale')}>Grayscale</button></div>
            {active.processed && <button className="control" disabled={busy} onClick={() => { replace({ ...active, processed: undefined, points: undefined }); notify('Original preview restored.'); }}><RotateCcw size={14} /> Restore original</button>}
          </Section>
          <Section title="Feature points">
            <button className="control accent" disabled={busy} onClick={() => process('corners')}><Crosshair size={15} /> Detect corners</button>
            {active.points && <label className="toggle-row features-toggle"><span>{overlay ? <Eye size={15} /> : <EyeOff size={15} />} {number(active.points.length)} detected</span><input type="checkbox" aria-label="Show feature points" checked={overlay} onChange={e => setOverlay(e.target.checked)} /><i /></label>}
          </Section>
          <button className="remove-control" disabled={busy} onClick={() => remove(active)}><Trash2 size={15} /> Remove image</button>
        </>}
      </aside>
    </main>

    <footer className="status">
      <span className="status-local"><i /> Local session</span>
      <span className={notice.error ? 'notice error' : 'notice'} role={notice.error ? 'alert' : 'status'} title={notice.text}>{busy ? 'Working…' : notice.text || 'Ready'}</span>
      <span className="status-version">Parallax Studio <b>v0.1.0</b></span>
    </footer>

    <input type="file" ref={photos} multiple accept="image/jpeg,image/png,image/webp" hidden onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    <input type="file" ref={projects} accept=".parallax,application/json" hidden onChange={e => { const file = e.target.files?.[0]; if (file) openFile(file); e.target.value = ''; }} />
    {dialog && <div className="modal-backdrop" onClick={() => setDialog(null)}>
      <form role="dialog" aria-modal="true" aria-labelledby="dialog-title" className="dialog" onSubmit={submitName} onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') setDialog(null); }}>
        <h2 id="dialog-title">{dialog === 'new' ? 'New project' : 'Rename project'}</h2>
        <label>Project name<input autoFocus maxLength={80} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Untitled project" /></label>
        <div className="dialog-actions"><button type="button" onClick={() => setDialog(null)}>Cancel</button><button className="primary" type="submit">{dialog === 'new' ? 'Create project' : 'Rename'}</button></div>
      </form>
    </div>}
  </div>;
}
