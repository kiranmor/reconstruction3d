export type Point = [number, number];
export type Picture = {
  id: string;
  name: string;
  type: string;
  bytes: number;
  modified: number;
  original: string;
  width: number;
  height: number;
  processed?: { url: string; width: number; height: number };
  points?: Point[];
};
export type Project = { version: 1; name: string; images: Picture[] };
export const formats = ['image/png', 'image/jpeg', 'image/webp'];
export const maxPixels = 16_777_216;
export const maxFile = 25 * 1024 * 1024;
export const newProject = (name = 'Untitled project'): Project => ({ version: 1, name, images: [] });

const imageUrl = (value: unknown): value is string => typeof value === 'string'
  && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(value);
const dimensions = (value: { width: number; height: number }) =>
  Number.isSafeInteger(value.width) && Number.isSafeInteger(value.height)
  && value.width > 0 && value.height > 0 && value.width * value.height <= maxPixels;

export function parseProject(text: string): Project {
  let project: Project;
  try { project = JSON.parse(text); } catch { throw new Error('This file is not valid project JSON.'); }
  if (!project || project.version !== 1 || typeof project.name !== 'string' || !project.name.trim()
    || project.name.length > 80 || !Array.isArray(project.images)) {
    throw new Error('This file is not a supported Parallax project.');
  }
  const ids = new Set<string>();
  for (const image of project.images) {
    if (!image || typeof image.id !== 'string' || !image.id || ids.has(image.id)
      || typeof image.name !== 'string' || !formats.includes(image.type)
      || !Number.isSafeInteger(image.bytes) || image.bytes < 1 || image.bytes > maxFile
      || !Number.isFinite(image.modified) || !imageUrl(image.original)
      || !image.original.startsWith('data:' + image.type + ';') || !dimensions(image)
      || (image.processed !== undefined && (!image.processed || !imageUrl(image.processed.url) || !dimensions(image.processed)))) {
      throw new Error('The project contains an invalid image entry.');
    }
    const active = image.processed ?? image;
    if (image.points !== undefined && (!Array.isArray(image.points) || image.points.length > 500
      || !image.points.every(point => Array.isArray(point) && point.length === 2
      && point.every(Number.isFinite) && point[0] >= 0 && point[1] >= 0
      && point[0] < active.width && point[1] < active.height))) {
      throw new Error('The project contains invalid feature coordinates.');
    }
    ids.add(image.id);
  }
  return project;
}

export function saveProject(project: Project) {
  const blob = new Blob([JSON.stringify(project)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = (project.name.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[.-]+|[.-]+$/g, '') || 'project') + '.parallax';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
