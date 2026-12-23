// One LaTeX sentence in, small HTML out: mathematics as MathML, article macros applied, references as numbers. Used by references.py.
const katex=require('katex')
const {quotes,macros,numbers}=JSON.parse(require('fs').readFileSync(0,'utf8'))
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
const math=(tex,displayMode)=>katex.renderToString(tex.replace(/\\(label|tag)\{[^}]*\}/g,'').replace(/\\(qedhere|nonumber)/g,''),{displayMode,macros:{...macros},output:'mathml',strict:false}).replace(/<annotation[\s\S]*?<\/annotation>/g,'')
const words=s=>esc(s.replace(/\\cite(?:\[([^\]]*)\])?\{[^}]*\}/g,(_,at)=>'['+(at||'cited here')+']')
  .replace(/\\(?:eqref|[cC]?ref)\{([^}]*)\}/g,(_,id)=>numbers[id]??'(…)')
  .replace(/\\(?:begin|end)\{[a-z*]+\}(?:\[[^\]]*\])?/g,'').replace(/\\(?:emph|textbf|textit|text)\{([^}]*)\}/g,'$1')
  .replace(/\\S(?![a-z])\s*/g,'§').replace(/\\(?:item|medskip|smallskip|noindent|qedhere|bigskip)\b/g,'').replace(/---?/g,'–').replace(/``|''/g,'"').replace(/~|\\[ ,]/g,' '))
const parts=/(\\\[[\s\S]*?\\\]|\\begin\{(equation|align|gather|multline)\*?\}[\s\S]*?\\end\{\2\*?\}|\$[^$]+\$)/
process.stdout.write(JSON.stringify(quotes.map(q=>{
  const out=[];let rest=q,m
  while((m=parts.exec(rest))){
    out.push(words(rest.slice(0,m.index)))
    const x=m[0]
    if(x[0]==='$')out.push(math(x.slice(1,-1),false))
    else if(x.startsWith('\\['))out.push(math(x.slice(2,-2),true))
    else{const body=x.replace(/^\\begin\{[a-z]+\*?\}/,'').replace(/\\end\{[a-z]+\*?\}$/,'');out.push(math(m[2]==='equation'?body:'\\begin{'+(m[2]==='align'?'aligned':'gathered')+'}'+body+'\\end{'+(m[2]==='align'?'aligned':'gathered')+'}',true))}
    rest=rest.slice(m.index+x.length)
  }
  return (out.join('')+words(rest)).replace(/\s+/g,' ').trim()
})))
