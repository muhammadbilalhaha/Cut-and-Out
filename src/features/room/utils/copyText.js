export async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(value); return true; } catch {}
  }
  // Useful for local LAN HTTP, where Clipboard API is unavailable.
  const input = document.createElement('textarea');
  input.value = value;
  input.style.cssText = 'position:fixed;opacity:0;left:0;top:0;';
  document.body.appendChild(input);
  input.select();
  try { return document.execCommand('copy'); }
  catch { return false; }
  finally { input.remove(); }
}
