export class GameAudio {
  constructor(volume=.5) { this.volume=volume;this.context=null;this.nextNote=0;this.note=0; }
  async unlock() {
    this.context??=new (window.AudioContext||window.webkitAudioContext)();
    if (this.context.state==='suspended') await this.context.resume();
  }
  tone(freq,duration=.15,type='sine',strength=.12) {
    if (!this.context||this.context.state!=='running'||!this.volume) return;
    const now=this.context.currentTime;
    const osc=this.context.createOscillator(),gain=this.context.createGain();
    osc.type=type;osc.frequency.value=freq;
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(this.volume*strength,now+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(gain).connect(this.context.destination);osc.start();osc.stop(now+duration);
  }
  effect(name) {
    const notes={mote_picked:880,lantern_lit:660,pulse:196,player_hit:110,jump:440,dash:330,
      won:1046,lost:130,shade_spawned:98,countdown:740,charm_picked:1174,wind:220,drifter_steal:165};
    if (notes[name]) this.tone(notes[name],name==='lantern_lit'||name==='won'?.65:.18,name==='player_hit'?'triangle':'sine');
  }
  music(time,active) {
    if (!active||time<this.nextNote) return;
    const melody=[220,329.63,440,293.66,261.63,392,329.63,246.94];
    this.tone(melody[this.note++%melody.length],1.5,'sine',.045);
    this.nextNote=time+1.1;
  }
}

