'use strict';
function attachLeadForm(form) {
  const status = document.getElementById('formStatus');
  const button = form.querySelector('button[type="submit"]');
  let busy = false, submissionId = null, fingerprint = '', widget = null, token = '';
  const setStatus = (message, state) => {status.textContent=message;status.dataset.state=state;};
  const resetVerification = () => {token='';if(widget!==null && window.turnstile)window.turnstile.reset(widget);};
  button.disabled=true;
  // Render only after the dialog opens, so the widget has a visible container.
  let initializing=false;
  async function initializeVerification() {
    if(initializing || !form.closest('dialog').open) return;
    initializing=true;
    try {
      const response=await fetch('/api/leads',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      const config=await response.json();
      if(!response.ok || typeof config.siteKey!=='string')throw new Error('configuration');
      await new Promise((resolve,reject)=>{
        if(window.turnstile){resolve();return;}
        const script=document.createElement('script');
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onload=resolve;script.onerror=reject;document.head.appendChild(script);
      });
      widget=window.turnstile.render('#leadVerification',{sitekey:config.siteKey,action:'lead',
        callback:value=>{token=value;button.disabled=busy;setStatus('','');},
        'expired-callback':()=>{token='';button.disabled=true;},
        'error-callback':()=>{token='';button.disabled=true;setStatus('Verification unavailable. Please reload and try again.','error');}});
    } catch {
      setStatus('Online enquiries are temporarily unavailable. Please contact hooksfly@gmail.com.','error');
    }
  }
  new MutationObserver(initializeVerification).observe(form.closest('dialog'),{attributes:true,attributeFilter:['open']});
  initializeVerification();
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;
    const fields=new FormData(form);
    const payload={name:String(fields.get('name')||'').trim(),phone:String(fields.get('phone')||'').trim(),
      email:String(fields.get('email')||'').trim(),volume:String(fields.get('volume')||''),website:String(fields.get('website')||''),
      consent:form.querySelector('.consent input').checked,services:fields.getAll('services')};
    if(!payload.services.length){setStatus('Please select at least one service.','error');form.querySelector('.service-select').open=true;return;}
    if(!form.reportValidity())return;
    if(!token){setStatus('Please complete security verification.','error');return;}
    const currentFingerprint=JSON.stringify(payload);
    if(currentFingerprint!==fingerprint || !submissionId){submissionId=crypto.randomUUID();fingerprint=currentFingerprint;}
    payload.requestId=submissionId;payload.turnstileToken=token;
    busy=true;button.disabled=true;button.textContent='Sending your enquiry…';setStatus('Sending your enquiry…','pending');
    try {
      const response=await fetch('/api/leads',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(40000)});
      const result=await response.json();
      if(!response.ok || result.ok!==true)throw new Error(result.message || 'Could not confirm your enquiry. Please try again.');
      setStatus('Thank you! Your enquiry has been submitted. The Hooksfly team will contact you about your creative plan.','success');
      form.reset();submissionId=null;fingerprint='';
    } catch(error) {
      setStatus(error.name==='TimeoutError'?'We could not confirm your enquiry. Please try again; your enquiry ID is retained.':
        (error.message==='Failed to fetch'?'Connection unavailable. Please try again.':error.message),'error');
    } finally {
      busy=false;button.textContent='Register for Free Creatives';button.disabled=true;resetVerification();
    }
  });
}
