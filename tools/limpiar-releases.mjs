// Deja en GitHub solo la última Release de cada programa: la app (vX.Y.Z) y el Creador (creador-vX.Y.Z).
// Lo que se borra es la Release o el borrador con su .exe; las etiquetas de git y el historial no se tocan.
// Uso: node tools/limpiar-releases.mjs            solo muestra qué borraría
//      node tools/limpiar-releases.mjs --borrar   lo borra
import { pathToFileURL } from 'node:url';

const PROGRAMS = [
  { tag: /^v(\d+)\.(\d+)\.(\d+)$/, exe: /^Arena-Live-v\d+\.\d+\.\d+-Windows-portable\.exe$/ },
  { tag: /^creador-v(\d+)\.(\d+)\.(\d+)$/, exe: /^Creador-de-Narradores(-v\d+\.\d+\.\d+)?\.exe$/ }
];

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

// Se conserva la publicada más nueva que tenga su .exe completo (de ella se actualiza la app instalada)
// y, si existe, el borrador más nuevo que venga después. Solo se borra lo anterior a algo que se conserva.
export function obsoleteReleases(releases) {
  return PROGRAMS.flatMap(({ tag, exe }) => {
    const all = releases.flatMap(release => {
      const match = tag.exec(release.tag_name || '');
      if (!match) return [];
      const complete = (release.assets || []).some(asset => exe.test(asset.name) && asset.state === 'uploaded' && asset.size > 1_000_000);
      return [{ release, complete, version: match.slice(1).map(Number) }];
    }).sort((a, b) => compare(b.version, a.version));
    const published = all.find(item => !item.release.draft && item.complete);
    const draft = all.find(item => item.release.draft && item.complete);
    return all.filter(item => {
      const newest = item.release.draft
        ? [published, draft].filter(Boolean).sort((a, b) => compare(b.version, a.version))[0]
        : published;
      return newest && compare(item.version, newest.version) < 0;
    }).map(item => item.release);
  });
}

async function main() {
  const { GH_TOKEN, GITHUB_REPOSITORY } = process.env;
  const base = `https://api.github.com/repos/${GITHUB_REPOSITORY}/releases`;
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'Arena-Live-Releases' };
  const releases = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${base}?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status} al listar las Releases.`);
    const list = await res.json();
    releases.push(...list);
    if (list.length < 100) break;
  }
  const remove = process.argv.includes('--borrar');
  const obsolete = obsoleteReleases(releases);
  for (const release of obsolete) {
    if (remove) {
      const res = await fetch(`${base}/${release.id}`, { method: 'DELETE', headers });
      if (!res.ok && res.status !== 404) throw new Error(`GitHub respondió ${res.status} al borrar ${release.tag_name}.`);
    }
    console.log(`${remove ? 'Borrada' : 'Se borraría'}: ${release.tag_name}${release.draft ? ' (borrador)' : ''}`);
  }
  if (!obsolete.length) console.log('No hay Releases antiguas.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
