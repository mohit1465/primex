Object.assign(icons,{
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',
 blocks:'<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="13" y="14" width="7" height="7" rx="1.5"/><path d="m17 2 5 5-5 5-5-5z"/>',
 'file-code-2':'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M10 12l-2 2.5 2 2.5m4-5 2 2.5-2 2.5"/>'
})
function arrow(){const el=document.createElement('span');el.innerHTML=icon('right');return el}
