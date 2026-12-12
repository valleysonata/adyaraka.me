// GitHub Pages cannot set noindex on a PDF. Serve compressed bytes and
// let the browser reconstruct the original file for preview or download.
export async function openResumeFile(source) {
  const response = await fetch(source);
  if (!response.ok) throw new Error('Unable to load the résumé.');
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const pdf = await new Response(stream, {
    headers: { 'Content-Type': 'application/pdf' },
  }).blob();
  return URL.createObjectURL(pdf);
}
