const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), Module=require('node:module'), ts=require('typescript');
function load(file) {
  const name=path.resolve(__dirname,'..',file), mod=new Module(name,module);mod.filename=name;mod.paths=Module._nodeModulePaths(path.dirname(name));
  mod._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,name);
  return mod.exports;
}
const {InteractionSound}=load('lib/interaction-sound.ts');
function fakeAudio({blocked=false}={}) {
  const nodes=[], events=[];
  class AudioContext {
    state='suspended'; currentTime=0;destination={};sampleRate=8000;
    async resume(){if(blocked)throw Error('autoplay blocked');this.state='running';events.push('resume');}
    async suspend(){this.state='suspended';events.push('suspend');}
    async close(){this.state='closed';events.push('close');}
    createOscillator(){const node={type:'',frequency:{setValueAtTime:(v)=>events.push(['hz',v]),exponentialRampToValueAtTime:()=>{}},connect:()=>{},disconnect:()=>{},start:()=>events.push('start'),stop:()=>events.push('stop')};nodes.push(node);return node;}
    createGain(){return {gain:{value:1,setValueAtTime:()=>{},exponentialRampToValueAtTime:v=>events.push(['gain',v])},connect:()=>{},disconnect:()=>{}};}
    createBiquadFilter(){return {type:'',frequency:{value:0},Q:{value:0},connect:()=>{},disconnect:()=>{}};}
    createBuffer(channels,length){const data=new Float32Array(length);return {getChannelData:()=>data};}
    createBufferSource(){const node={buffer:null,connect:()=>{},disconnect:()=>{},start:()=>events.push('start'),stop:()=>events.push('stop')};nodes.push(node);return node;}
  }
  return {AudioContext,nodes,events};
}
test('no sound runs before a user gesture; click and navigation cues remain short and quiet',async()=>{
  const previous=global.window,fake=fakeAudio();global.window={AudioContext:fake.AudioContext};
  try {
    const engine=new InteractionSound();engine.play('press');assert.equal(fake.nodes.length,0);
    // A press is one tone plus one grain of noise; a page change is two tones over a soft swell.
    assert.equal(await engine.unlock(),true);engine.play('press');assert.equal(fake.nodes.length,2);
    engine.play('navigate');assert.equal(fake.nodes.length,5);
    assert.ok(fake.events.filter(e=>Array.isArray(e)&&e[0]==='gain').every(e=>e[1]<=.16));
    engine.suspend();engine.play('press');assert.equal(fake.nodes.length,5);
    await engine.unlock();engine.play('toggle');assert.equal(fake.nodes.length,8);
    engine.close();assert.ok(fake.events.includes('close'));
  }finally{global.window=previous;}
});
test('hover is throttled and audio API denial never breaks navigation',async()=>{
  const previous=global.window,fake=fakeAudio();global.window={AudioContext:fake.AudioContext};
  try {
    const engine=new InteractionSound();await engine.unlock();engine.play('hover');engine.play('hover');assert.equal(fake.nodes.length,2);
    engine.play('scroll');engine.play('scroll');assert.equal(fake.nodes.length,3);engine.close();
    global.window={AudioContext:fakeAudio({blocked:true}).AudioContext};assert.equal(await new InteractionSound().unlock(),false);
    global.window={};assert.equal(await new InteractionSound().unlock(),false);
  }finally{global.window=previous;}
});
