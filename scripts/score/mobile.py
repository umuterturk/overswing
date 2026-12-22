"""Playwright smoke test of the release with real MP3 decoders and touch input."""

from playwright.sync_api import sync_playwright
import http.server, threading, json, subprocess, os
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[2])
runs = json.loads(
    subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            """
import {startOpening,stepJourney} from './src/external/overswingJourney.js';
let run=startOpening(42),results=[null];
for(let index=0;index<3;index++){
 results.push(structuredClone(run));
 run.encounter.engineState.deal.T=run.encounter.effectiveTarget;
 run=stepJourney(run,{type:'FINISH_GATE'});
 run=stepJourney(run,{type:'SKIP_RELIC'});
}
console.log(JSON.stringify(results));
""",
        ]
    )
)
os.chdir("dist")


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = "http://127.0.0.1:" + str(server.server_port)
probe = """
window.parts=[];window.hits=[];window.rooms=[];window.tracks=[];window.ctxs=[];window.meters=[];
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
 if(!this.loop && Math.abs(this.buffer?.duration-20)<.1) parts.push([args[0],args[1],this.playbackRate.value]);
 if(this.loop && Math.abs(this.loopEnd-this.loopStart-12)<.001) rooms.push(this.loopStart);
 if(!this.loop && Math.abs(this.buffer?.duration-11.47)<.08) hits.push(args[1]);
 if(this.loop && this.loopEnd-this.loopStart>30)tracks.push([this.loopEnd-this.loopStart,args[0],this.buffer.sampleRate]);
 return start.apply(this,args)
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
 if(dest===this.context.destination && this.context instanceof AudioContext){
  let meter=this.context.createAnalyser();meter.fftSize=4096;
  meters.push(meter);ctxs.push(this.context);
  connect.call(this,meter);
 }
 return connect.call(this,dest,...args)
};
window.level=()=>{let arr=new Float32Array(4096);meters.at(-1).getFloatTimeDomainData(arr);return Math.max(...arr)};
"""


def check(p, count):
    p.wait_for_function(
        "tracks.length>=" + str(count) + " && level()>.0002", timeout=15000
    )
    values = p.evaluate("tracks.slice(-3)")
    assert [x[0] for x in values] == [60, 60, 120], values
    assert len(set(x[1] for x in values)) == 1 and all(x[2] == 24000 for x in values)
    assert p.evaluate('ctxs.filter(c=>c.state==="running").length') == 1


with sync_playwright() as w:
    for engine in os.getenv("AUDIO_BROWSERS","webkit,chromium").split(","):
        exe = os.getenv("CHROME_BIN")
        options = (
            dict(executable_path=exe, args=["--disable-gpu", "--no-zygote"])
            if exe and engine == "chromium"
            else {}
        )
        b = getattr(w, engine).launch(**options)
        for gate in [0, 2, 3]:
            p = b.new_page(
                **w.devices["iPhone 13" if engine == "webkit" else "Pixel 5"]
            )
            errors = []
            p.on("pageerror", lambda msg: errors.append(str(msg)))
            p.on(
                "console",
                lambda msg: (
                    print(msg.text[:200]) if msg.type in ["warning", "error"] else None
                ),
            )
            p.add_init_script(probe)
            if gate:
                p.add_init_script(
                    "localStorage.setItem('card-game-lab.overswing.journey.v1',JSON.stringify("
                    + json.dumps(runs[gate])
                    + "))"
                )
            p.goto(url)
            p.locator(".os-audio-settings-trigger").first.wait_for(timeout=12000)
            assert p.evaluate("tracks.length===0")
            p.locator(".os-audio-settings-trigger").first.tap()
            check(p, 3)
            title = p.locator(".os-audio-current-track").inner_text().lower()
            assert ["ritual", "", "furnace", "iron"][gate] in title, title
            print(engine, gate, title, p.evaluate("tracks"), flush=True)
            if gate != 3:
                p.locator(".os-audio-done").tap()
            if not gate:
                p.locator("button.play").tap()
                check(p, 6)
                p.locator(".metal.flip").wait_for(timeout=15000)
                p.locator(".metal.flip").tap()
                p.evaluate(
                    "dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))"
                )
                p.touchscreen.tap(11, 110)
                check(p, 9)
                p.locator(".os-audio-settings-trigger").first.tap()
                assert (
                    "furnace"
                    in p.locator(".os-audio-current-track").inner_text().lower()
                )
                p.locator(".os-audio-restart").tap()
                check(p, 12)
                print(engine, "home → play → flip → restore → restart OK", flush=True)
            if gate == 3:
                # Test the native range inputs via React change events.
                # Isolate music. Muting just the score leaves the room bed audible.
                p.locator("input[type=range]").last.evaluate(
                    """element=>{
                    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,0);
                    element.dispatchEvent(new Event('input',{bubbles:true}));
                    }"""
                )
                for value in [0, 25]:
                    p.locator("input[type=range]").first.evaluate(
                        """(element,value)=>{
                    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(element,value);
                    element.dispatchEvent(new Event('input',{bubbles:true}));
                    }""",
                        value,
                    )
                    if value == 0:
                        p.wait_for_timeout(400)
                        assert p.evaluate('ctxs.every(c => c.state==="closed")')
                    else:
                        check(p, 6)
                print(engine, "mute and unmute OK", flush=True)
            assert not errors, errors
            p.close()
        # SFX-only mode must still decode the room, Shield and Shuffle while
        # leaving the score completely idle, including after an interruption.
        p = b.new_page(**w.devices["iPhone 13" if engine == "webkit" else "Pixel 5"])
        p.on("pageerror", lambda msg: errors.append(str(msg)))
        p.add_init_script(probe)
        p.add_init_script("""localStorage.setItem('overswing_sound_v2',
            JSON.stringify({musicVolume:0,sfxVolume:70}))""")
        p.goto(url + "?showcase=30&gate=3")
        p.locator(".os-audio-settings-trigger").first.tap()
        p.wait_for_function("rooms.length===1 && level()>.0002", timeout=15000)
        assert p.evaluate("Math.abs(rooms[0]-48)<.08 && tracks.length===0")
        p.locator(".os-audio-done").tap()
        p.locator(".os8-ability-shield").tap()
        p.wait_for_function("hits.some(t=>Math.abs(t-3.55)<.08)", timeout=5000)
        p.evaluate("dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))")
        p.locator(".os-audio-settings-trigger").first.tap()
        p.wait_for_function("rooms.length===2 && level()>.0002", timeout=10000)
        p.locator(".os-audio-done").tap()
        p.locator(".os8-ability-shuffle").tap()
        p.wait_for_function("hits.some(t=>Math.abs(t-2.2)<.08)", timeout=5000)
        assert p.evaluate("tracks.length===0 && ctxs.filter(c=>c.state==='running').length===1")
        assert not errors, errors
        print(engine, "music off, throne ambience, shield, recovery and shuffle OK", flush=True)
        p.close()
        for chapter in range(5):
            p = b.new_page(**w.devices["iPhone 13" if engine == "webkit" else "Pixel 5"])
            p.on("pageerror", lambda msg: errors.append(str(msg)))
            p.add_init_script(probe)
            level = (chapter+1)*6
            p.goto(url + f"?showcase={level}&gate=3")
            canvas = p.locator(f'.furnace canvas[data-chapter="{chapter+1}"]')
            canvas.wait_for()
            p.wait_for_function("document.querySelector('.chapterAir').width!==300")
            pixels = "()=>document.querySelector('.chapterAir').toDataURL()"
            frame = p.evaluate(pixels)
            p.wait_for_timeout(350)
            assert frame != p.evaluate(pixels)
            p.emulate_media(reduced_motion="reduce")
            p.wait_for_timeout(250)
            frame = p.evaluate(pixels)
            p.wait_for_timeout(200)
            assert frame == p.evaluate(pixels)
            p.locator(".os-audio-settings-trigger").first.tap()
            check(p, 3)
            p.wait_for_function("parts.length>0", timeout=8500)
            at, offset, rate = p.evaluate("parts[0]")
            beat = (at-p.evaluate("tracks[0][1]")) * 128/60
            assert abs(beat-round(beat)) < .001 and abs(offset-4*chapter)<.08
            assert p.evaluate("Math.abs(rooms[0]-"+str(12*chapter)+")<.08")
            assert not errors, errors
            print(engine, level, "motion, reduced motion, ambience and chapter part OK", flush=True)
            p.close()
        b.close()
