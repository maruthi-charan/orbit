"""Orbit Desktop. Local-only utilities and opt-in GitHub CLI actions."""
import json, os, pathlib, queue, re, secrets, shutil, subprocess, threading, time, urllib.request, urllib.error, webbrowser
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog
from pathlib import Path
from urllib.parse import urlencode
SITE='https://maruthi-orbit.bravestoat16384.chatgpt.site/'
def request(port,path,data=None,timeout=10):
    if port not in (11434,11435,8188): raise ValueError("Unsupported local port")
    req=urllib.request.Request('http://127.0.0.1:'+str(port)+path,data=None if data is None else json.dumps(data).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=timeout) as r:
        return r.read() if path.startswith('/view?') else json.load(r)

def chat(text):
    for port in (11435,11434):
        try: models=request(port,'/api/tags')['models']
        except (OSError,ValueError,KeyError): continue
        if not models: continue
        names=[m['name'] for m in models if not re.search('cloud|embed|vision-only',m['name'],re.I)]
        if not names: continue
        name=next((n for n in ['qwen3:4b','gemma3:4b','qwen2.5:3b'] if n in names),names[0])
        result=request(port,'/api/chat',{'model':name,'messages':[{'role':'user','content':text}],'stream':False,'options':{'num_predict':700}},timeout=300)
        return name+'\n'+result['message']['content']
    raise RuntimeError('Start Ollama on port 11435 or 11434 and install a local chat model first.')

def workflow(prompt,checkpoint):
    def node(name,**opts): return {'class_type':name,'inputs':opts}
    return {
      '1':node('CheckpointLoaderSimple',ckpt_name=checkpoint),
      '2':node('CLIPTextEncode',text=prompt,clip=['1',1]),
      '3':node('CLIPTextEncode',text='distorted, blurry, watermark',clip=['1',1]),
      '4':node('EmptyLatentImage',width=512,height=512,batch_size=1),
      '5':node('KSampler',seed=secrets.randbits(40),steps=20,cfg=7,sampler_name='euler',scheduler='normal',denoise=1,model=['1',0],positive=['2',0],negative=['3',0],latent_image=['4',0]),
      '6':node('VAEDecode',samples=['5',0],vae=['1',2]),
      '7':node('SaveImage',filename_prefix='Orbit',images=['6',0])
    }
def image(text,checkpoint):
    names=request(8188,'/object_info/CheckpointLoaderSimple')['CheckpointLoaderSimple']['input']['required']['ckpt_name'][0]
    if checkpoint not in names: raise ValueError('Choose the exact installed SD 1.5 checkpoint name. Found: '+', '.join(names[:12]))
    job=request(8188,'/prompt',{'prompt':workflow(text,checkpoint)},timeout=60)['prompt_id']
    for _ in range(450):
        time.sleep(2)
        result=request(8188,'/history/'+job).get(job)
        if not result: continue
        if result.get('status',{}).get('status_str')=='error':raise RuntimeError('Image generation failed. Check ComfyUI memory and model compatibility.')
        out=result['outputs']['7']['images'][0]
        b=request(8188,'/view?'+urlencode(out),timeout=40)
        target=Path.home()/'Pictures'/'Orbit';target.mkdir(parents=True,exist_ok=True)
        p=target/('Orbit-'+secrets.token_hex(6)+'.png')
        p.write_bytes(b)
        return 'Image saved to '+str(p)
    raise TimeoutError('Still waiting. Check ComfyUI history.')
def search(root,q):
    hits=[]
    for folder,sub,names in os.walk(root,followlinks=False):
        sub[:]=[d for d in sub if d not in ['.git','node_modules','__pycache__']]
        for n in names:
            if q.casefold() in n.casefold():
                hits.append(str(Path(folder)/n))
                if len(hits)==100:return '\n'.join(hits)+'\nShowing the first 100 matches.'
    return '\n'.join(hits) or 'No filenames matched.'
def github(args):
    cli=shutil.which('gh')
    if not cli:raise RuntimeError('Install the GitHub CLI and sign in using gh auth login first.')
    r=subprocess.run([cli,*args],capture_output=True,text=True,timeout=60,env={**os.environ,'GH_PROMPT_DISABLED':'1','GH_HOST':'github.com'})
    if r.returncode:raise RuntimeError(r.stderr.strip()[:450] or 'Check gh auth status.')
    return r.stdout.strip()
def main():
    root=tk.Tk();root.title('Orbit Desktop');root.geometry('810x640');root.configure(bg='#101020')
    def heading(s):tk.Label(root,text=s,bg='#101020',fg='#d2caef',font=('Segoe UI',12)).pack(pady=7)
    heading('ORBIT     /     Windows companion')
    heading('Enter a prompt, filename, repository name or new display name.')
    entry=tk.Text(root,height=5,wrap='word',font=('Segoe UI',12),bg='#24243d',fg='white',insertbackground='white');entry.pack(fill='x',padx=18)
    bar=tk.Frame(root,bg='#101020');bar.pack(pady=10)
    output=tk.Text(root,wrap='word',bg='#1b1b30',fg='#f1efff',font=('Segoe UI',11));output.pack(fill='both',expand=True,padx=18,pady=16)
    items=queue.Queue();busy=False
    def log(s):output.insert('end',str(s)+'\n\n');output.see('end')
    def update():
        nonlocal busy
        while not items.empty():busy=False;log(items.get())
        root.after(200,update)
    def job(fn):
        nonlocal busy
        if busy:return log('Wait for the current job.')
        busy=True;log('Working…')
        def task():
            try:items.put(fn())
            except Exception as e:items.put('Could not complete: '+str(e))
        threading.Thread(target=task,daemon=True).start()
    def handle(action):
        text=entry.get('1.0','end').strip()
        if action=='Open Orbit':return webbrowser.open(SITE)
        if action in ('Notepad','Calculator','Explorer'):
            app={'Notepad':'notepad.exe','Calculator':'calc.exe','Explorer':'explorer.exe'}[action]
            system=Path(os.environ.get('SystemRoot','C:/Windows'))
            binary=(system if action=='Explorer' else system/'System32')/app
            if binary.is_file():return subprocess.Popen([str(binary)])
            return log('Windows app unavailable.')
        if action=='GitHub repos':return job(lambda:github(['repo','list','--limit','50']))
        if action=='Timer':
            n=simpledialog.askinteger('Timer','Minutes',minvalue=1,maxvalue=1440)
            if n:root.after(n*60000,lambda:(root.bell(),messagebox.showinfo('Orbit reminder',text or 'Timer finished')));log('Timer set. Keep this window open.')
            return
        if not text:return log('Enter text above.')
        if action=='Local chat':return job(lambda:chat(text))
        if action=='Find files':
            folder=filedialog.askdirectory()
            if folder:job(lambda:search(folder,text))
        elif action=='Save note':
            name=filedialog.asksaveasfilename(defaultextension='.txt',filetypes=[('Plain text','*.txt')])
            if name:Path(name).write_text(text,encoding='utf8');log('Note saved.')
        elif action=='Local image':
            ck=simpledialog.askstring('SD 1.5','Exact SD 1.5 checkpoint filename installed in ComfyUI')
            if ck:job(lambda:image(text,ck))
        elif action in ('Private repo','Display name'):
            if action=='Private repo' and not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,99}',text):return log('Enter only a valid repository name.')
            if action=='Display name' and (len(text)>60 or '\n' in text):return log('Enter a single display name.')
            try:account=github(['api','user','--jq','.login'])
            except Exception as e:return log(e)
            if not messagebox.askyesno('Confirm GitHub action',account+' · '+action+'\n'+text+'\nContinue?'):return
            def run():
                if github(['api','user','--jq','.login'])!=account:raise RuntimeError('GitHub account changed.')
                if action=='Private repo':return github(['repo','create',account+'/'+text,'--private','--add-readme'])
                return github(['api','--method','PATCH','user','-f','name='+text,'--jq','.name'])
            job(run)
    for i,name in enumerate(['Open Orbit','Local chat','Local image','Find files','Save note','Timer','Notepad','Calculator','Explorer','GitHub repos','Private repo','Display name']):
        tk.Button(bar,text=name,command=lambda n=name:handle(n),width=15,bg='#423777',fg='white',font=('Segoe UI',10)).grid(row=i//4,column=i%4,padx=3,pady=4)
    log('Only selected folders are searched. Local AI requires running Ollama or ComfyUI. GitHub actions use the signed-in gh account. No automatic uploads.')
    update();root.mainloop()
if __name__=='__main__':main()
