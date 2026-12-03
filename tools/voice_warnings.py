# hlasové výstrahy stíhačky po slovensky: libespeak-ng (ctypes, hlas sk+f3) → 16 kHz WAV → data/voice-warnings.js
# použitie: python3 tools/voice_warnings.py data/voice-warnings.js
# (Chrome na Linuxe nevidí hlasy speech-dispatcher, preto sú hlásenia vopred nahraté – fungujú všade aj offline)
import ctypes, wave, sys, struct, base64, io, json

lib=ctypes.CDLL('libespeak-ng.so.1')
sr=lib.espeak_Initialize(2,0,None,0)          # AUDIO_OUTPUT_SYNCHRONOUS
buf=[]
CB=ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
def cb(wav,n,ev):
    if wav and n>0: buf.extend(wav[i] for i in range(n))
    return 0
c=CB(cb); lib.espeak_SetSynthCallback(c)
lib.espeak_SetVoiceByName(b'sk+f3'); lib.espeak_SetParameter(1,175,0); lib.espeak_SetParameter(3,60,0)   # hlas, rýchlosť, výška
def synth(text):
    buf.clear(); t=text.encode('utf-8')
    lib.espeak_Synth(t,len(t)+1,0,0,0,0x1,None,None)   # espeakCHARS_UTF8
    lib.espeak_Synchronize()
    return list(buf)
PH={'pullup':'Ťahaj hore! Ťahaj hore!','stall':'Pád! Pád!','over_g':'Preťaženie!','gear':'Podvozok!','gearspd':'Rýchlosť podvozka!','alt':'Výška!',
    'missile':'Raketa! Raketa! Svetlice!','lzp':'Zakázaný priestor! Opusti priestor!','radar':'Radar!','lzpnear':'Pozor, zakázaný priestor!'}
out={}
for k,text in PH.items():
    smp=synth(text); step=sr/16000; smp=[smp[int(i*step)] for i in range(int(len(smp)/step))]
    b=io.BytesIO(); w=wave.open(b,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(struct.pack('<%dh'%len(smp),*smp)); w.close()
    out[k]='data:audio/wav;base64,'+base64.b64encode(b.getvalue()).decode()
open(sys.argv[1],'w').write('/* hlasové výstrahy stíhačky po slovensky – syntéza eSpeak NG (hlas sk+f3), tools/voice_warnings.py */\nwindow.LEVICE_VOICE_WARN='+json.dumps(out)+';\n')
print(sys.argv[1], sum(len(v) for v in out.values())//1024, 'kB')
