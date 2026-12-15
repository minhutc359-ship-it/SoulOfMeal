"""Soul of Meal — original eight-scene handheld soundtrack. No samples or MIDI files.
Rebuild from the score with Python 3.10+, numpy, scipy and ffmpeg (libmp3lame).
Each digit is a scale degree on an eighth note, '-' sustains and '.' rests.
A second 16-bar pass changes lead, percussion, counterpoint and ornamentation.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1] / 'src/music'
SR = 32000
TAU = 2 * np.pi
MAJOR = (0,2,4,5,7,9,11)
MINOR = (0,2,3,5,7,8,10)
# Scene, tonic, tempo, scale, A and B harmonies and melodies.
SCORES = [
 ('login', 62, 106, MAJOR, '15644325 64513625',
  '3-5-6.58 7--5253- 6.53-2-1 4---6-5- 4-68-6.4 3--5235- 2-4-3652 5---.235',
  '6--8-965 4-68-6-4 572-975- 8---.532 3-57-535 6--86-53 24-6-412 5---2...'),
 ('village', 65, 116, MAJOR, '14251645 36412511',
  '.35-3-21 4-6.5-41 2.46-426 5---..23 5-3.8-75 6-53-2-1 4.6-8564 5---.235',
  '7.57-532 3-68-653 4-68.654 3--5853- 2-46-42. 25-7-952 8.53-231 1---..12'),
 ('forest', 62, 98, MINOR, '16471531 47631541',
  '5..8-53- 6--3-6.. 4.16-54- 2---7-2. 3.5-8-53 2--57-.. 3.75-32- 1---..13',
  '4-68-6-4 7..92-47 8-6.3-16 7---5-32 3.5-8.53 2-57-5.2 4--6-421 1---....'),
 ('adventure', 60, 125, MAJOR, '16451345 62514325',
  '1-3.5-68 6-53-16- 4.68-654 5---.235 8.85-321 3-57-53- 4-686541 2---..23',
  '68-96-53 4--2.426 7-95-72- 8---..53 4-6.8-64 3-575-32 2-4-6524 5---.552'),
 ('adventure_battle', 64, 154, MINOR, '11674175 63174561',
  '1.135-83 5-3532.1 6.816-53 7.247-54 4-6486.4 3.535-31 2-457542 5--..235',
  '8-68-653 7-57-532 1.135-8. 9-724752 4-68-641 5.725752 6-831635 8---..51'),
 ('epic_boss_battle', 59, 170, MINOR, '16154175 67453651',
  '1.51.358 6-816.35 8-5351.3 2.525--. 4.64.864 3-531.35 7-427.24 5---25.5',
  '8.68-653 9-794752 4-16.468 7---5.25 3-753-57 8-636.18 9-757542 1--.1.35'),
 ('tcg', 63, 132, MINOR, '14371625 46713561',
  '3.5-1.53 46-8.641 3.75-357 2---47.2 3.58.5-3 6-31-6.3 2.46-42. 5---2.53',
  '46-8-641 6.86-356 7-49-742 8---.531 3.57-532 5-72-5.2 6.83-653 1---..51'),
 ('chess', 60, 140, MAJOR, '14253645 65214751',
  '53.1385. 4-68.654 2.42-642 5-72-5.. 3.57.753 6-83-653 4.146-84 5--.2523',
  '6-358-63 7.29-752 4-624-12 3---..35 8-641-46 7.42.729 5-729752 1---..23'),
]

def degree(key, scale, n):
    return key + scale[(n-1)%7] + 12*((n-1)//7)

def render(score, index):
    name, key, bpm, scale, harmony, part_a, part_b = score
    rng = np.random.default_rng(86711 + index)
    quick = bpm >= 130
    fighting = 'battle' in name
    unit = 30 / bpm
    duration = int(round(256 * unit * SR))
    mix = np.zeros((duration+SR*3, 2), dtype=np.float32)
    def add(start, data, pan=0):
        offset = round(start*unit*SR)
        balance = np.sqrt(np.array([1-pan,1+pan]) * .5)
        mix[offset:offset+len(data)] += data[:,None] * balance
    def note(start, pitch, steps, timbre, amp, pan=0):
        freq = 440 * 2**((pitch-69)/12)
        attack, tail = {'reed':(.014,.078), 'fife':(.025,.11), 'brass':(.025,.064),
                        'strings':(.092,.24), 'pluck':(.006,.137), 'bell':(.004,.48),
                        'bass':(.006,.067), 'keys':(.006,.175)}[timbre]
        hold = steps*unit
        t = np.arange(round((hold+tail)*SR))/SR
        p = TAU * freq * t
        s = np.sin
        env = np.minimum(1,t/attack)*np.clip(1-(t-hold)/tail,0,1)**2
        if timbre in ('reed','fife','brass'):
            p += .45*s(TAU*5.35*t)*np.minimum(1,t*3) - .6*(1-np.exp(-t*220))
            if timbre == 'fife':
                y = s(p)+.24*s(2*p)+.085*s(3*p)+.018*rng.normal(size=len(p))
            elif timbre == 'brass':
                y = sum(s(k*p+.05*k)*np.exp(-.29*(k-1)) / k**.3 for k in range(1,8))
                y += .18*s(p/2)
            else:
                y = s(p)+.18*s(2*p)+.34*s(3*p)+.13*s(5*p)+.06*s(7*p)
            y *= .8 + .2*np.exp(-t*13)
        elif timbre == 'strings':
            y = sum((s(p*k*1.003)+s(p*k*.997))*.47 / k**1.45 for k in range(1,7))
        elif timbre == 'bass':
            y = (s(p)+.48*s(2*p)+.19*s(3*p)+.08*s(4*p))*np.exp(-1.8*t)
        elif timbre == 'bell':
            y = (s(p)+.3*s(2.007*p)+.17*s(3.95*p)*np.exp(-t*11))*np.exp(-4.1*t)
        elif timbre == 'keys':
            y = (s(p+.54*s(2*p)*np.exp(-8*t))+.32*s(2*p))*np.exp(-2.9*t)
        else:
            y = (s(p)+.54*s(2*p)+.27*s(3*p)+.16*s(4*p))*np.exp(-8.7*t)
        add(start,y*env*amp,pan)
    def drum(start,kind,amp):
        t = np.arange(round(.22*SR))/SR
        if kind=='kick':
            y = np.sin(TAU*(53*t+1.67*(1-np.exp(-t*56))))*np.exp(-18*t)
        else:
            snare = kind=='snare'
            y = sosfilt(butter(2, 1250 if snare else 6400, fs=SR, btype='highpass',output='sos'),rng.normal(size=len(t)))
            if snare: y = y*.63 + .52*np.sin(TAU*181*t)
            y *= np.exp((-24 if snare else -56)*t)
        add(start,y*amp,.17 if kind=='hat' else -.06)
    def d(n): return degree(key,scale,n)
    for i,(root,line) in enumerate(zip(harmony.replace(' ','')*2, (part_a.split()+part_b.split())*2,strict=True)):
        assert len(line)==8 and len(harmony)==17
        a = i * 8
        b = i%16>=8
        repeat = i>=16
        chord = int(root)
        pitches = [d(chord+k) for k in (0,2,4,7)]
        bass = pitches[0] - 24
        if bass < 35: bass += 12
        if bass > 47: bass -= 12
        # Voiced, sustained harmony and interleaved pizzicato. Keep space under the melody.
        for j,m in enumerate(pitches[:3]):
            voice = m - (24 if m>=key+9 else 12)
            note(a,voice,7.65,'strings',.068 if quick else .082,[-.57,.51,-.18][j])
            for k in ([1.49,3,5.5,7] if quick else [2,6]):
                note(a+k+j*.018,voice,.72,'pluck' if quick or name=='village' else 'keys',.102 if quick else .084,.42)
        for k,h in enumerate(([0,1,2,1,0,2,3,1] if (i//4)%2==0 else [0,2,1,2,3,2,1,2])):
            if k%2 or b or repeat:
                note(a+k+.035, pitches[h]-12, .86,'keys' if quick else 'pluck',.107,-.53)
        for k,step in ([(0,0),(1,0),(3,7),(4,0),(5.5,7),(7,12)] if quick else [(0,0),(3.5,12),(4,7),(6.5,7)]):
            note(a+k, bass+step, .82 if quick or k%1 else 1.78,'bass',.224 if step==0 else .16)
        for k,ch in enumerate(line):
            if not ch.isdigit(): continue
            n = int(ch)
            length = 1
            while k+length < 8 and line[k+length]=='-': length+=1
            tone = ('brass' if fighting else 'reed') if b!=repeat else ('reed' if quick else 'fife')
            note(a+k,d(n),length-.135,tone,.243 if quick else .274,.07)
            if (k==0 or length>=2) and (b or repeat):
                note(a+k+.018,d(n-2),length-.15,'fife' if repeat else 'keys',.09,-.26)
            if (k==0 and i%2==0) or (length>2 and not quick):
                note(a+k,d(n)+12,1.2,'bell',.075,.26)
        if i%4==3 or (repeat and i%2==1):
            for k,h in enumerate([2,1,0,1]):
                note(a+6+k*.5,pitches[h],.47,'bell' if not quick else 'pluck',.097,-.44)
        groove = 1 if quick else (.32 if name in ('login','forest') else .61)
        for k in ([0,3,4,6.5] if fighting else [0,4]): drum(a+k,'kick',groove*.31)
        for k in ([2,6,7,7.5] if i%4==3 else [2,6]): drum(a+k,'snare',groove*(.128 if k<=6 else .088))
        for k in range(8): drum(a+k,'hat',groove*(.046 if k%2 else .024))
    # Fold instrument releases and echoes across the loop point, avoiding an end-of-track fade.
    mix[:len(mix)-duration] += mix[duration:]
    main = mix[:duration]
    wet = main.copy()
    for delay,amount in [(.028,.09),(.054,.07),(.123,.052),(unit*1.5,.099),(unit*3,.04)]:
        wet += np.roll(main[:,::-1],round(delay*SR),axis=0)*amount
    output = np.tanh(wet*1.15)
    output *= .87 / np.max(np.abs(output))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                    '-map_metadata','-1','-metadata','artist=Soul of Meal','-metadata','title='+name,
                    '-c:a','libmp3lame','-b:a','96k',str(ROOT/(name+'.mp3'))],input=output.astype('<f4').tobytes(),check=True)
    print(name, round(duration/SR,2), 'seconds', flush=True)

if __name__=='__main__':
    ROOT.mkdir(exist_ok=True)
    for index,score in enumerate(SCORES):
        render(score, index)
