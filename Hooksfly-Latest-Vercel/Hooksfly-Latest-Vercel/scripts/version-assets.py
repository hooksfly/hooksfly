"""Run after editing local JS/CSS. Media filenames already use content hashes."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
p=root/'index.html';text=p.read_text()
for name in ['app.js','leads.js','pixel.js','video-loading.js','style.css','blueprint.css']:
 digest=hashlib.sha256((root/name).read_bytes()).hexdigest()[:12]
 text=re.sub(r'(["\'])'+re.escape(name)+r'(?:\?[^"\']*)?(["\'])',lambda m:m[1]+name+'?v='+digest+m[2],text)
p.write_text(text)
print('Updated CSS/JS cache-busting URLs.')
