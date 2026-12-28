import React from 'react';
import {createPortal} from 'react-dom';
import './abilityDialog.css';

export function AbilityDialog({title,crest,pending,onClose,children}){
  const close=React.useRef(null);
  React.useEffect(()=>{
    const previous=document.activeElement;
    close.current.focus({preventScroll:true});
    return ()=>previous?.focus({preventScroll:true});
  },[]);
  function handleKey(e){
    if(e.key==='Escape'&&!pending)onClose();
    if(e.key!=='Tab')return;
    const controls=[...e.currentTarget.querySelectorAll('button:enabled,[tabindex="0"]')];
    e.preventDefault();
    const i=controls.indexOf(document.activeElement);
    controls[(i+controls.length+(e.shiftKey?-1:1))%controls.length]?.focus();
  }
  return createPortal(<div className="os8-history-overlay deck-shade" role="presentation">
    <div className="deck-shell">
      <section className="os8-revealed-dialog" role="dialog" aria-modal="true"
        aria-labelledby="os8-history-title" onKeyDown={handleKey}>
        {crest}
        <button type="button" ref={close} className="os8-history-close"
          onClick={onClose} disabled={pending} aria-label={'Close '+title.toLowerCase()}>×</button>
        <h3 id="os8-history-title">{title}</h3>
        <div className="deck-divider" aria-hidden="true">◆</div>
        {children}
      </section>
    </div>
  </div>,document.body);
}
