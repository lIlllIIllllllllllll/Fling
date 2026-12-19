// 플링 (Fling): a dating app that lives beside the chat. Swipe background men of the story's world, text them,
// and let one into the story once he likes you enough. Everything the AI reads is English; Korean is display only.

const KEY = 'fate', P_STORY = 'fate_story', P_PEEK = 'fate_peek', P_ALONE = 'fate_alone', P_REL = 'fate_rel';
const COST0 = { judge: 10, pin: 10, handle: 60, gift: 10, info: 25, draw: 20, zap: 15, boost: 20, likes: 25, find: 12 };
// 🎉 while the team's half-price event runs, paid features cost half (a gift to someone stays what it is)
const COST = new Proxy(COST0, { get: (o, k) => (k !== 'gift' && typeof o[k] === 'number' && evOn('half') ? Math.ceil(o[k] / 2) : o[k]) });
const FREE_FINDS = 3;
const ctx = () => SillyTavern.getContext();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// 🔔 Fling's own notes, in Fling's look: over the Fling window while it is open, at the top of the screen while it is closed
// go: what a tap on the note does (open the room it is about); without it a tap just closes the note
function toast(t, go = null) {
    if (String(t ?? '').includes(STOP)) return;   // a stopped call says nothing more than the stop itself
    try {
        let host = $('fate-toasts'); if (!host) { host = document.createElement('div'); host.id = 'fate-toasts'; document.body.appendChild(host); }
        const box = $('fate'), r = ui.open && box ? box.getBoundingClientRect() : null;
        Object.assign(host.style, r?.width ? { left: `${r.left + r.width / 2}px`, top: `${Math.max(0, r.top) + 14}px`, maxWidth: `${Math.min(380, r.width - 28)}px` } : { left: '50%', top: '14px', maxWidth: 'min(380px, calc(100vw - 24px))' });
        host.style.fontFamily = fontOf();
        const el = document.createElement('div'); el.className = 'ft-toast'; el.textContent = String(t ?? ''); el.addEventListener('click', () => { el.remove(); if (typeof go === 'function') try { go(); } catch (e) { /* the room is gone */ } });
        host.appendChild(el); while (host.childElementCount > 3) host.firstElementChild.remove();
        setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3200);
    } catch (e) { /* no screen */ }
}

// ---------- words: the English key goes to the AI, the Korean label is only shown ----------
// traits, grouped the way dating apps group them; the key is the English the AI reads
const TRAIT_GROUPS = [
    ['성격', [['kind', '다정한'], ['playful', '장난스러운'], ['calm', '차분한'], ['blunt', '무뚝뚝한'], ['shy', '수줍은'], ['bold', '적극적인'], ['witty', '웃긴'], ['serious', '진지한'], ['proud', '도도한'], ['affectionate', '애교 많은'], ['mature', '어른스러운'], ['wild', '제멋대로인'], ['mysterious', '비밀 많은'], ['cheerful', '밝은'], ['honest', '솔직한'], ['sensitive', '섬세한'], ['laidback', '느긋한'], ['stubborn', '고집 있는'], ['loyal', '한결같은'], ['romantic', '로맨틱한'], ['flirty', '플러팅 잘하는'], ['jealous', '질투 많은'], ['cynical', '시니컬한'], ['caring', '챙겨 주는']]],
    ['라이프', [['smart', '똑똑한'], ['sporty', '운동하는'], ['artsy', '예술적인'], ['rich', '돈 많은'], ['homebody', '집돌이'], ['outdoorsy', '밖돌이'], ['workaholic', '일 중독'], ['foodie', '미식가'], ['gamer', '게이머'], ['bookworm', '책벌레'], ['traveler', '여행가'], ['partier', '파티 좋아하는'], ['night_owl', '올빼미'], ['early_bird', '아침형'], ['fashionable', '옷 잘 입는'], ['neat', '깔끔한']]],
    ['몸 · 분위기', [['tall', '키 큰'], ['muscular', '근육질'], ['slender', '슬림한'], ['pretty_boy', '곱상한'], ['rugged', '남성미'], ['cute', '귀여운'], ['sexy', '섹시한'], ['baby_face', '동안'], ['deep_voice', '목소리 좋은']]],
];
const TRAITS = TRAIT_GROUPS.flatMap((g) => g[1]);
const TYPES = [['sunshine', '햇살'], ['cool', '냉미남'], ['tsundere', '츤데레'], ['tease', '능글'], ['danger', '위험한 남자'], ['puppy', '댕댕이'], ['genius', '괴짜 천재'], ['obsessive', '집착'], ['prince', '왕자님'], ['player', '바람둥이'], ['nerd', '너드'], ['manly', '상남자'], ['boyish', '소년미'], ['older', '연상미'], ['younger', '연하미'], ['yandere', '얀데레']];
// 👀 what shows in a picture: the same words for the 이끌림 chips and for the donated pictures' tags
const LOOK_GROUPS = [
    ['머리색', [['black_hair', '흑발'], ['brown_hair', '갈색 머리'], ['blond_hair', '금발'], ['silver_hair', '은발 · 백발'], ['red_hair', '빨간 머리'], ['pink_hair', '분홍 머리'], ['blue_hair', '파란 머리'], ['green_hair', '초록 머리'], ['purple_hair', '보라 머리']]],
    ['머리 길이', [['short_hair', '짧은 머리'], ['long_hair', '장발']]],
    ['얼굴 · 스타일', [['dogface', '강아지상'], ['catface', '고양이상'], ['foxface', '여우상'], ['bearface', '곰상'], ['wolfface', '늑대상'], ['monolid', '무쌍'], ['glasses', '안경'], ['piercing', '피어싱'], ['tattooed', '타투'], ['suit', '정장']]],
];
const LOOKS = LOOK_GROUPS.flatMap((g) => g[1]);
const ATTR = [...TYPES, ...TRAITS, ...LOOKS];
const ATTR_GROUPS = [['유형', TYPES], ...TRAIT_GROUPS, ...LOOK_GROUPS];
// a picture's tags are written with the chips' Korean names (a few short forms work too)
const TAG_ALIAS = { 은발: 'silver_hair', 백발: 'silver_hair', 갈색: 'brown_hair', 빨강: 'red_hair', 분홍: 'pink_hair', 핑크: 'pink_hair', 파랑: 'blue_hair', 초록: 'green_hair', 보라: 'purple_hair', 짧은머리: 'short_hair', 긴머리: 'long_hair', 수트: 'suit', 수트핏: 'suit' };
const tagKeys = (t) => [...new Set(String(t ?? '').split(/[,，]/).map((x) => x.trim()).filter(Boolean).map((x) => ATTR.find((a) => a[1] === x || a[1].replace(/\s/g, '') === x.replace(/\s/g, ''))?.[0] ?? TAG_ALIAS[x.replace(/\s/g, '')]).filter(Boolean))];
// chips that were folded into others, or moved to 👀 looks
const ATTR_MOVE = { gentle: 'kind', stoic: 'blunt' };
function migrateAttr(d) {
    let ch = false;
    const fx = (a) => { if (!Array.isArray(a)) return a; const o = [...new Set(a.map((k) => ATTR_MOVE[k] ?? k))]; if (o.join() !== a.join()) ch = true; return o; };
    if (d.want) { d.want.on = fx(d.want.on); d.want.off = fx(d.want.off); }
    for (const c of [...(d.deck ?? []), ...(d.passed ?? []), ...Object.values(d.people ?? {})]) {
        if (c.type && !TYPES.some((x) => x[0] === c.type)) { const m = ATTR_MOVE[c.type] ?? c.type; if (ATTR.some((x) => x[0] === m)) c.tags = [...new Set([...(c.tags ?? []), m])]; c.type = ''; ch = true; }
        c.on = fx(c.on); c.off = fx(c.off);
    }
    return ch;
}
// chips laid out under small group headings, so a long list stays easy to scan
const groupChips = (act, groups, on) => groups.map(([l, pool]) => `<p class="ft-label ft-glabel">${l}</p>${chips(act, pool, on)}`).join('');
const AGES = [[20, '20대'], [30, '30대'], [40, '40대 이상']];
// what someone is on Fling for: the key and the English go to the AI, the Korean is shown
const WISH = [['now', '당장 만나요', 'meeting up in person soon'], ['hot', '화끈한 대화', 'hot, flirty, steamy texting'], ['deal', '달콤한 거래', 'a sweet arrangement: gifts or money in return for company and attention'], ['slow', '천천히 알아가요', 'getting to know someone slowly, maybe something real'], ['friend', '친구 구해요', 'a friend first, nothing pushed']];
const wishOf = (k) => WISH.find((w) => w[0] === k);
// 🤫 secret desires: chosen privately, shown only where both chose the same
// 🏳️ whom he is into: set only when his profile or card says it outright; everyone else is left unset
const ORIENT = [['straight', '이성애', 'straight, only into women'], ['gay', '동성애', 'gay, only into men'], ['bi', '양성애', 'bisexual, into women and men'], ['open', '미정', 'has never put a label on it']];
const mySex = (d) => ((d?.me?.sex ?? cfg().sex) === 'm' ? 'm' : 'f');
const myPos = (d) => d?.me?.pos ?? (cfg().pos || '');
// 🛏 who leads in bed (왼 = top, 른 = bottom): set from the donor list or my profile, used only with orientations shown
const POS = [['top', '왼', 'the top'], ['bottom', '른', 'the bottom'], ['switch', '리버스', 'a switch, happy either way']];
const posOf = (x) => ({ 왼: 'top', 공: 'top', top: 'top', 른: 'bottom', 수: 'bottom', bottom: 'bottom', 리버스: 'switch', 리버시블: 'switch', switch: 'switch' })[String(x ?? '').trim().toLowerCase()] ?? '';
// both wanting the same fixed side is a mismatch; a switch fits anyone
const posClash = (c, d) => !!(c.pos && myPos(d) && c.pos !== 'switch' && myPos(d) !== 'switch' && c.pos === myPos(d));
function posText(p, d) {
    if (!oriOn() || !p.pos) return '';
    const u = myName(), me = POS.find((x) => x[0] === myPos(d)), o = POS.find((x) => x[0] === p.pos);
    if (posClash(p, d)) return `\nIn bed you are ${o[2]}, and ${u} wants to be ${me[2]} too. That does not fit, and you know it: it is a real sticking point you tease about, haggle over or balk at, as your nature would; it is not settled just because ${u} pushes.`;
    return `\nIn bed you are ${o[2]}.${me && me[0] !== 'switch' ? ` ${u} wants to be ${me[2]}, which suits you.` : ''}`;
}
// off (the default): plain man-meets-woman dating, no orientation anywhere
const oriOn = () => !!cfg().orient;
// 👣 "you two have passed each other": off unless asked for, since it makes a stranger act as if he knew you
const crossOn = () => !!cfg().crossed;
// with orientations shown, anonymous corners still show my sex: who flirts depends on it
const sexSeen = (d) => (oriOn() ? (mySex(d) === 'm' ? 'a man' : 'a woman') : '');
const intoMe = (c, d) => !oriOn() || !((c.orient === 'straight' && mySex(d) === 'm') || (c.orient === 'gay' && mySex(d) === 'f'));
function orientText(p, d) {
    if (!oriOn()) return '';
    const u = myName(), me = mySex(d) === 'm' ? 'a man' : 'a woman', o = ORIENT.find((x) => x[0] === p.orient);
    if (!intoMe(p, d)) return `\nYou are ${o[2]}, and ${u} is ${me}, so romance with ${u} is off the table for you. You do not flirt. The first time it matters, say so plainly and kindly, with no disgust and no lecture; if ${u} is good company, you can still become friends.`;
    if ((p.orient ?? 'open') === 'open') return mySex(d) === 'm' && (d.me.sex ?? cfg().sex) ? `\nYou have never put a label on whom you are into, and ${u} is a man, which may be new for you: hesitate, get curious or simply go with it, as your nature would.` : '';
    return `\nYou are ${o[2]}.`;
}
const DESIRES = [['lead', '리드하기', 'taking the lead'], ['led', '리드당하기', 'being led'], ['tease', '애태우기', 'teasing the other slowly'], ['teased', '애태워지기', 'being teased slowly'], ['praising', '칭찬해주기', 'giving praise'], ['praise', '칭찬받기', 'being praised'], ['rough', '거칠게 하기', 'being rough with the other'], ['roughed', '거칠게 당하기', 'being handled roughly'], ['order', '명령하기', 'giving orders'], ['ordered', '명령받기', 'taking orders'], ['own', '소유하기', 'being possessive, claiming the other as theirs'], ['owned', '소유당하기', 'being claimed and possessed'], ['care', '돌봐주기', 'pampering and taking care of the other'], ['cared', '돌봄받기', 'being pampered and taken care of'], ['punish', '벌주기', 'handing out playful punishments'], ['punished', '벌받기', 'being playfully punished'], ['tie', '묶기', 'tying the other up'], ['tied', '묶이기', 'being tied up'], ['show', '보여주기', 'showing off, being watched'], ['watch', '지켜보기', 'watching'], ['begged', '애원하게 만들기', 'making the other beg'], ['beg', '애원하기', 'begging'], ['spoil', '선물 퍼주기', 'spoiling the other with gifts and money'], ['spoiled', '선물 받기', 'being spoiled with gifts and money'], ['roleplay', '상황극', 'roleplay'], ['risky', '아슬아슬한 곳', 'risky places'], ['talk', '야한 말', 'dirty talk'], ['touch', '스킨십', 'lots of touch and cuddling'], ['kiss', '긴 키스', 'long, slow kissing'], ['slow', '느리고 다정하게', 'slow and tender'], ['allnight', '밤새도록', 'going all night'], ['pics', '야한 사진 주고받기', 'trading racy photos'], ['names', '호칭 놀이', 'pet names and titles'], ['jealous', '질투 놀이', 'playing with jealousy'], ['secret', '몰래 하는 연애', 'keeping it a secret from everyone'], ['toys', '장난감', 'toys']];
// a giving side fits its receiving side, not itself; what two people do together fits when both chose it
const FITS = { lead: 'led', led: 'lead', tease: 'teased', teased: 'tease', praising: 'praise', praise: 'praising', rough: 'roughed', roughed: 'rough', order: 'ordered', ordered: 'order', own: 'owned', owned: 'own', care: 'cared', cared: 'care', punish: 'punished', punished: 'punish', tie: 'tied', tied: 'tie', show: 'watch', watch: 'show', begged: 'beg', beg: 'begged', spoil: 'spoiled', spoiled: 'spoil' };
const shared = (p, d) => (p.desires ?? []).filter((k) => (d.me.secret ?? []).includes(FITS[k] ?? k));
const desKo = (k) => DESIRES.find((x) => x[0] === k)?.[1] ?? k, desEn = (k) => DESIRES.find((x) => x[0] === k)?.[2] ?? k;
const sharedKo = (p, d) => shared(p, d).map((k) => (FITS[k] ? `${desKo(FITS[k])} ↔ ${desKo(k)}` : desKo(k))).join(', ');
// 📋 the rest of my profile: all optional; the Korean is shown, the English goes to the AI
const INFO = [
    ['body', '체형', [['slim', '마른', 'slim'], ['avg', '보통', 'average build'], ['fit', '탄탄', 'fit and toned'], ['curvy', '글래머', 'curvy'], ['soft', '통통', 'soft and plump']]],
    ['edu', '학력', [['hs', '고졸', 'finished high school'], ['col', '대학 재학', 'in college'], ['grad', '대졸', 'college graduate'], ['top', '명문대', 'top university graduate'], ['phd', '대학원', 'graduate degree']]],
    ['family', '집안', [['plain', '평범', 'an ordinary family'], ['warm', '화목', 'a close, warm family'], ['well', '여유', 'a well-off family'], ['rich', '부유', 'a wealthy family'], ['top', '명문가', 'a powerful old-money family']]],
    ['drink', '술', [['no', '안 마셔요', 'does not drink'], ['some', '가끔', 'drinks now and then'], ['lots', '좋아해요', 'loves a drink']]],
    ['smoke', '담배', [['no', '비흡연', 'non-smoker'], ['yes', '흡연', 'smoker']]],
    ['contact', '연락', [['fast', '칼답', 'answers texts right away'], ['mid', '보통', 'answers texts at a normal pace'], ['slow', '느긋하게', 'answers texts whenever they feel like it']]],
    ['love', '연애 스타일', [['push', '직진', 'goes straight for what they want in love'], ['game', '밀당', 'loves a little push and pull'], ['slow', '천천히', 'takes love slowly'], ['friend', '친구처럼', 'wants a partner who is also a best friend']]],
    ['pet', '반려동물', [['none', '없어요', 'has no pets'], ['dog', '강아지', 'has a dog'], ['cat', '고양이', 'has a cat'], ['want', '키우고 싶어요', 'wants a pet someday']]],
    ['faith', '종교', [['none', '무교', 'not religious'], ['christ', '기독교', 'Christian'], ['catholic', '천주교', 'Catholic'], ['buddha', '불교', 'Buddhist'], ['other', '기타', 'has another faith']]],
    ['marry', '결혼관', [['no', '생각 없어요', 'not thinking about marriage'], ['someday', '언젠가', 'open to marriage someday'], ['soon', '빨리 하고 싶어요', 'wants to marry soon']]],
    ['mbti', 'MBTI', ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP', 'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'].map((x) => [x.toLowerCase(), x, `MBTI ${x}`])],
    ['live', '사는 곳', [['alone', '자취', 'lives alone'], ['family', '본가', 'lives with family'], ['share', '룸메이트', 'lives with roommates']]],
    ['rhythm', '생활 패턴', [['morning', '아침형', 'a morning person'], ['night', '저녁형', 'a night person'], ['owl', '올빼미', 'up most of the night']]],
    ['workout', '운동', [['never', '안 해요', 'never works out'], ['some', '가끔', 'works out now and then'], ['daily', '매일', 'works out every day']]],
    ['diet', '식성', [['all', '다 잘 먹어요', 'eats anything'], ['spicy', '매운 거 좋아요', 'loves spicy food'], ['veg', '채식', 'vegetarian'], ['light', '소식', 'eats little']]],
    ['date', '데이트', [['home', '집 데이트', 'likes staying in together on dates'], ['food', '맛집 탐방', 'likes food dates'], ['active', '액티비티', 'likes active dates'], ['drive', '드라이브', 'likes going for drives'], ['culture', '전시 · 공연', 'likes culture dates']]],
    ['touch', '스킨십', [['slow', '천천히', 'takes touch slowly'], ['natural', '자연스럽게', 'lets touch come naturally'], ['fast', '빨리', 'is quick to get physical']]],
    ['jealous', '질투', [['none', '없어요', 'is not the jealous type'], ['some', '조금', 'gets a little jealous'], ['lots', '많아요', 'gets very jealous']]],
    ['kids', '자녀 계획', [['want', '원해요', 'wants children'], ['no', '생각 없어요', 'does not want children'], ['unsure', '아직 몰라요', 'is unsure about children']]],
];
// 💬 profile questions I can pick and answer, the way dating apps let you (up to three); the English goes to the AI
const QA_GROUPS = [
    ['나에 대해', [['weekend', '주말엔 보통', 'On a usual weekend I'], ['proud', '은근 자랑하고 싶은 것', 'Something I am secretly proud of'], ['unpopular', '나만의 이상한 취향', 'My unpopular opinion'], ['comfort', '힘들 때 날 살리는 것', 'What gets me through a bad day'], ['small', '사소한 행복', 'A small thing that makes me happy'], ['friends', '친구들이 말하는 나', 'My friends would describe me as'], ['never', '절대 못 하는 것', 'Something I could never do'], ['lately', '요즘 빠져 있는 것', 'What I am into lately']]],
    ['연애', [['green', '이러면 반해요', 'I fall for someone who'], ['red', '이건 진짜 별로', 'An instant turn-off for me'], ['first', '첫 데이트로 좋은 곳', 'My ideal first date'], ['love', '내 애정 표현 방식', 'How I show affection'], ['want', '연인에게 바라는 단 하나', 'The one thing I want in a partner'], ['last', '마지막 연애에서 배운 것', 'What my last relationship taught me'], ['text', '연락은 이렇게', 'How I like to text'], ['jealous', '질투 나는 순간', 'When I get jealous']]],
    ['재미', [['two', '진실 둘 거짓 하나', 'Two truths and a lie'], ['song', '요즘 반복 재생', 'The song I keep replaying'], ['food', '평생 하나만 먹는다면', 'If I could eat one thing forever'], ['talent', '쓸데없는 특기', 'My useless talent'], ['lottery', '로또 되면 제일 먼저', 'If I won the lottery, first I would'], ['bet', '나랑 내기하면', 'Bet you cannot'], ['dare', '같이 해 보고 싶은 것', 'Something I want to try together'], ['secret', '아무도 모르는 사실', 'A fact almost nobody knows about me']]],
];
const QA = QA_GROUPS.flatMap((g) => g[1]);
// the details above, grouped on screen
const INFO_GROUPS = [['기본', ['body', 'edu', 'family', 'faith', 'mbti']], ['생활', ['live', 'rhythm', 'workout', 'drink', 'smoke', 'diet', 'pet']], ['연애', ['contact', 'love', 'date', 'touch', 'jealous', 'marry', 'kids']]];
const HOBBY_GROUPS = [
    ['운동', [['gym', '운동', 'working out'], ['run', '러닝', 'running'], ['hike', '등산', 'hiking'], ['swim', '수영', 'swimming'], ['yoga', '요가', 'yoga'], ['climb', '클라이밍', 'climbing'], ['golf', '골프', 'golf'], ['tennis', '테니스', 'tennis'], ['ski', '스키 · 보드', 'skiing and snowboarding'], ['bike', '자전거', 'cycling'], ['box', '복싱', 'boxing']]],
    ['문화', [['movie', '영화', 'films'], ['drama', '드라마', 'TV dramas'], ['music', '음악', 'music'], ['show', '공연', 'concerts and shows'], ['musical', '뮤지컬', 'musicals'], ['museum', '전시', 'exhibitions'], ['book', '독서', 'reading'], ['write', '글쓰기', 'writing'], ['art', '그림', 'drawing'], ['photo', '사진', 'photography'], ['instrument', '악기', 'playing an instrument']]],
    ['집콕 · 덕질', [['game', '게임', 'video games'], ['anime', '애니', 'anime'], ['webtoon', '웹툰', 'webtoons'], ['reality', '연애 프로', 'dating shows'], ['idol', '아이돌', 'idols'], ['board', '보드게임', 'board games'], ['figure', '레고 · 피규어', 'lego and figures'], ['pet', '반려동물', 'pets']]],
    ['먹고 마시기', [['food', '맛집', 'good food'], ['cafe', '카페', 'cafe hopping'], ['dessert', '디저트', 'desserts'], ['cook', '요리', 'cooking'], ['bake', '베이킹', 'baking'], ['wine', '와인', 'wine'], ['cocktail', '칵테일', 'cocktails'], ['night', '술자리', 'nights out']]],
    ['밖으로', [['trip', '여행', 'travel'], ['camp', '캠핑', 'camping'], ['drive', '드라이브', 'drives'], ['walk', '산책', 'walks'], ['shop', '쇼핑', 'shopping'], ['fashion', '패션', 'fashion'], ['dance', '춤', 'dancing'], ['karaoke', '노래방', 'karaoke'], ['fish', '낚시', 'fishing'], ['festival', '페스티벌', 'festivals']]],
];
const HOBBY = HOBBY_GROUPS.flatMap((g) => g[1]);
// 🎲 the 20-question quiz: each answer fills part of my profile (traits, who I go for, hobbies, details, MBTI, profile answers,
// the line and the longer intro); nothing here calls the AI. An answer = [label, { tags, on, off, hobbies, wish, info, mbti, secret, qa, bio, more }]
// mbti: one letter per axis question; qa: [question key, my answer]; bio: lines the profile line may use; more: a sentence for the longer intro
const QUIZ = [
    ['금요일 밤 9시, 나는 어디에?', [['집에서 영화 한 편', { tags: ['homebody'], hobbies: ['movie'], mbti: 'I', bio: ['금요일엔 집에서 영화 한 편'], more: '금요일 밤엔 집에서 영화 한 편 틀어 놓는 게 제일 좋아요.' }], ['친구들이랑 한잔', { tags: ['partier'], hobbies: ['night'], mbti: 'E', bio: ['금요일엔 무조건 한잔'], more: '금요일 밤엔 보통 친구들이랑 한잔하고 있어요.' }], ['혼자 밤 산책', { tags: ['calm'], hobbies: ['walk'], mbti: 'I', bio: ['밤 산책 좋아하는 사람'], more: '머리 복잡한 날엔 혼자 밤 산책을 나가요.' }], ['처음 가 보는 곳 탐방', { tags: ['outdoorsy'], hobbies: ['festival'], mbti: 'E', bio: ['새로운 곳 가는 거 좋아해요'], more: '안 가 본 동네나 가게를 찾아다니는 걸 좋아해요.' }]]],
    ['새 사람을 만나면 나는', [['먼저 말 걸고 금방 친해져요', { tags: ['cheerful', 'bold'], mbti: 'E' }], ['분위기 보다가 천천히', { tags: ['calm'], mbti: 'I' }], ['낯 엄청 가려요', { tags: ['shy'], mbti: 'I', more: '낯을 좀 가리는데 친해지면 말 많아져요.' }], ['상대 따라 달라요', { tags: ['laidback'], mbti: 'E' }]]],
    ['여행 계획은?', [['엑셀로 시간표까지', { tags: ['neat'], mbti: 'J', more: '여행 가면 계획은 제가 다 짜요.' }], ['큰 틀만 정하고 가요', { mbti: 'J' }], ['가서 정하면 되지', { tags: ['laidback'], mbti: 'P' }], ['계획? 일단 출발', { tags: ['wild'], mbti: 'P', more: '즉흥 여행 좋아해요. 일단 가고 봐요.' }]]],
    ['친구가 고민을 털어놓으면', [['해결책부터 같이 찾아요', { tags: ['smart'], mbti: 'T' }], ['일단 끝까지 들어 줘요', { tags: ['sensitive', 'caring'], mbti: 'F' }], ['같이 욕해 줘요', { tags: ['loyal'], mbti: 'F' }], ['팩트로 정리해 줘요', { tags: ['honest'], mbti: 'T' }]]],
    ['상상하는 게', [['재밌어요, 하루 종일 해요', { tags: ['artsy'], mbti: 'N', hobbies: ['write'] }], ['가끔 해요', { mbti: 'N' }], ['현실이 더 중요해요', { tags: ['serious'], mbti: 'S' }], ['당장 해 볼 수 있는 게 좋아요', { tags: ['sporty'], mbti: 'S' }]]],
    ['주말 낮, 시간이 비면', [['운동하러 가요', { tags: ['sporty'], hobbies: ['gym'], info: { workout: 'daily' }, more: '주말 낮엔 거의 운동하고 있어요.' }], ['게임 · 드라마 정주행', { tags: ['homebody', 'gamer'], hobbies: ['game', 'drama'], info: { workout: 'never' } }], ['카페 · 쇼핑', { tags: ['fashionable'], hobbies: ['cafe', 'shop'], info: { workout: 'some' } }], ['반려동물이랑 산책', { hobbies: ['pet', 'walk'], info: { pet: 'dog', workout: 'some' }, more: '강아지 산책시키는 게 하루 낙이에요.' }]]],
    ['아침형? 저녁형?', [['해 뜨면 일어나요', { tags: ['early_bird'], info: { rhythm: 'morning' } }], ['평범하게', { info: { rhythm: 'night' } }], ['새벽이 내 시간', { tags: ['night_owl'], info: { rhythm: 'owl' }, more: '새벽에 깨어 있는 날이 많아요.' }]]],
    ['요즘 제일 자주 하는 건?', [['책 · 글쓰기', { tags: ['bookworm'], hobbies: ['book', 'write'] }], ['음악 · 공연', { tags: ['artsy'], hobbies: ['music', 'show'] }], ['요리 · 베이킹', { tags: ['foodie'], hobbies: ['cook', 'bake'] }], ['덕질 (애니 · 웹툰 · 아이돌)', { hobbies: ['anime', 'webtoon', 'idol'] }], ['일', { tags: ['workaholic'], more: '요즘은 솔직히 일만 하고 살아요.' }]]],
    ['술 · 담배는?', [['둘 다 안 해요', { info: { drink: 'no', smoke: 'no' } }], ['술만 가끔', { info: { drink: 'some', smoke: 'no' } }], ['술 좋아해요', { info: { drink: 'lots', smoke: 'no' }, hobbies: ['wine'] }], ['둘 다 해요', { info: { drink: 'some', smoke: 'yes' } }]]],
    ['맛있는 거 하나 고르면', [['매운 거', { info: { diet: 'spicy' }, qa: ['food', '매운 거면 뭐든'] }], ['디저트', { hobbies: ['dessert'], info: { diet: 'all' }, qa: ['food', '케이크는 매일 먹을 수 있어요'] }], ['고기', { info: { diet: 'all' }, qa: ['food', '고기는 진리'] }], ['조금씩 여러 개', { info: { diet: 'light' }, qa: ['food', '조금씩 다 맛보는 게 좋아요'] }]]],
    ['첫 데이트로 가고 싶은 곳', [['분위기 좋은 카페', { hobbies: ['cafe'], info: { date: 'food' }, qa: ['first', '조용한 카페에서 오래 얘기하기'] }], ['줄 서는 맛집', { tags: ['foodie'], hobbies: ['food'], info: { date: 'food' }, qa: ['first', '맛집 웨이팅 같이 버텨 주기'] }], ['전시 · 공연', { hobbies: ['museum', 'show'], info: { date: 'culture' }, qa: ['first', '전시 보고 감상 나누기'] }], ['바다로 드라이브', { hobbies: ['drive', 'trip'], info: { date: 'drive' }, qa: ['first', '밤바다 드라이브'] }], ['방탈출 · 액티비티', { tags: ['playful'], hobbies: ['board'], info: { date: 'active' }, qa: ['first', '방탈출 같이 깨기'] }]]],
    ['연락은 어떻게?', [['칼답이 기본', { tags: ['affectionate'], info: { contact: 'fast' }, qa: ['text', '보이면 바로 답해요'] }], ['보통 속도', { info: { contact: 'mid' }, qa: ['text', '바빠도 하루에 몇 번은 꼭'] }], ['내킬 때 몰아서', { tags: ['mysterious'], info: { contact: 'slow' }, qa: ['text', '답이 늦어도 서운해하지 마요'] }], ['전화가 편해요', { tags: ['honest'], info: { contact: 'mid' }, qa: ['text', '문자보다 전화가 편해요'] }]]],
    ['좋아하는 사람이 생기면', [['먼저 직진', { tags: ['bold'], info: { love: 'push' }, qa: ['love', '좋으면 바로 티 나요'] }], ['다가오길 기다려요', { tags: ['shy'], info: { love: 'slow' }, qa: ['love', '티 안 내려다 다 들켜요'] }], ['조용히 챙겨 줘요', { tags: ['caring'], info: { love: 'friend' }, qa: ['love', '말보다 행동으로 챙겨요'] }], ['밀당 좀 해요', { tags: ['proud', 'flirty'], info: { love: 'game' }, qa: ['love', '쉽게는 안 넘어가요'] }]]],
    ['스킨십은?', [['천천히가 좋아요', { info: { touch: 'slow' } }], ['자연스럽게', { info: { touch: 'natural' } }], ['좋으면 바로', { tags: ['flirty'], info: { touch: 'fast' } }]]],
    ['질투는?', [['거의 안 해요', { tags: ['laidback'], info: { jealous: 'none' }, qa: ['jealous', '질투는 잘 안 하는 편'] }], ['조금 해요', { info: { jealous: 'some' }, qa: ['jealous', '나보다 다른 사람이랑 더 웃을 때'] }], ['많이 해요', { tags: ['jealous'], info: { jealous: 'lots' }, qa: ['jealous', '답장 늦는데 프사 바뀌었을 때'] }]]],
    ['자꾸 눈이 가는 사람은?', [['다정한 사람', { on: ['kind', 'caring', 'sunshine'] }], ['능글맞은 사람', { on: ['tease', 'witty', 'flirty'] }], ['차갑고 무심한 사람', { on: ['cool', 'mysterious', 'tsundere'] }], ['졸졸 따라오는 댕댕이', { on: ['puppy', 'affectionate', 'cheerful'] }], ['위험한 냄새 나는 사람', { on: ['danger', 'wild', 'sexy'] }]]],
    ['이런 사람은 절대 안 돼', [['무뚝뚝한 사람', { off: ['blunt'], qa: ['red', '대화가 안 이어지는 사람'] }], ['잘난 척하는 사람', { off: ['proud'], qa: ['red', '자기 자랑만 하는 사람'] }], ['제멋대로인 사람', { off: ['wild'], qa: ['red', '약속 안 지키는 사람'] }], ['집착하는 사람', { off: ['obsessive', 'jealous'], qa: ['red', '연락 집착'] }], ['바람기 있는 사람', { off: ['player'], qa: ['red', '여기저기 다 친절한 사람'] }]]],
    ['플링에 온 이유는?', [['당장 만나고 싶어서', { wish: 'now', bio: ['일단 얼굴 보고 얘기해요'] }], ['화끈한 대화', { wish: 'hot', bio: ['심심한 대화는 싫어요'] }], ['달콤한 거래', { wish: 'deal', bio: ['잘해 주면 잘해 줘요'] }], ['천천히 알아가려고', { wish: 'slow', bio: ['천천히 알아가요'] }], ['친구 구하려고', { wish: 'friend', bio: ['친구부터 해요'] }]]],
    ['결혼 · 미래는?', [['빨리 하고 싶어요', { tags: ['romantic'], info: { marry: 'soon', kids: 'want' } }], ['언젠가는', { info: { marry: 'someday', kids: 'unsure' } }], ['아직 생각 없어요', { info: { marry: 'no', kids: 'unsure' } }], ['안 할 거예요', { tags: ['cynical'], info: { marry: 'no', kids: 'no' } }]]],
    ['아무한테도 말 안 한 취향은?', [['리드당하는 게 좋아요', { secret: ['led', 'praise'] }], ['내가 리드하는 게 좋아요', { secret: ['lead', 'praising'] }], ['애태우는 밀당', { secret: ['tease', 'teased'] }], ['푹 안겨서 챙김받기', { secret: ['cared', 'touch'] }], ['비밀이에요', {}]]],
];
function applyQuiz(d, picks) {
    const one = (arr) => arr[Math.floor(Math.random() * arr.length)], tags = [], on = [], off = [], hob = [], info = {}, bio = [], more = [], qa = [], secret = [], axes = {};
    let wish = '';
    picks.forEach((k, i) => {
        const a = QUIZ[i]?.[1]?.[k]?.[1]; if (!a) return;
        tags.push(...(a.tags ?? [])); on.push(...(a.on ?? [])); off.push(...(a.off ?? [])); hob.push(...(a.hobbies ?? [])); secret.push(...(a.secret ?? [])); Object.assign(info, a.info ?? {});
        if (a.wish) wish = a.wish; if (a.bio) bio.push(one(a.bio)); if (a.more) more.push(a.more); if (a.qa) qa.push(a.qa);
        if (a.mbti) axes[a.mbti] = (axes[a.mbti] ?? 0) + 1;
    });
    const uniq = (a) => [...new Set(a)];
    // MBTI from the four pairs the questions lean on; a tie goes to the second answer's side
    const ax = (x, y) => ((axes[x] ?? 0) > (axes[y] ?? 0) ? x : (axes[y] ?? 0) > (axes[x] ?? 0) ? y : null);
    const mb = [ax('E', 'I'), ax('N', 'S'), ax('T', 'F'), ax('J', 'P')];
    if (mb.every(Boolean)) info.mbti = mb.join('').toLowerCase();
    // the quiz asks nothing about looks: the 👀 looks already picked (my own and the ones I go for) stay
    const look = (a) => (a ?? []).filter((k) => LOOKS.some((x) => x[0] === k));
    // the traits that came up most come first
    const count = tags.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map()), top = [...count.keys()].sort((a, b) => count.get(b) - count.get(a));
    d.me.tags = uniq([...top.slice(0, 6), ...look(d.me.tags)]).slice(0, 8); d.want.on = uniq([...on, ...look(d.want.on)]); d.want.off = uniq([...off, ...look(d.want.off)]).filter((k) => !d.want.on.includes(k));
    d.me.hobbies = uniq(hob).slice(0, 8); d.me.info = { ...(d.me.info ?? {}), ...info }; if (wish) d.me.wish = wish;
    if (secret.length) d.me.secret = uniq(secret).slice(0, 6);
    // up to three profile answers, the ones the quiz has words for; what I wrote myself stays
    const mine = (d.me.qa ?? []).filter((x) => String(x.a ?? '').trim());
    const add = qa.filter(([q]) => !mine.some((x) => x.q === q)).slice(0, Math.max(0, 3 - mine.length)).map(([q, a]) => ({ q, a, aEn: '' }));
    d.me.qa = [...mine, ...add];
    for (const x of add) toEn(x.a).then((en) => { if (x.a) { x.aEn = en || ''; save(); } });
    d.me.bio = bio.slice(0, 2).join(' · ').slice(0, 200); d.me.auto = true;
    if (!String(d.me.more ?? '').trim() && more.length) { d.me.more = more.slice(0, 4).join(' ').slice(0, 1000); const mv = d.me.more; d.me.moreEn = ''; toEn(mv).then((en) => { if (d.me.more === mv) { d.me.moreEn = en || ''; save(); } }); }
    const line = d.me.bio; d.me.bioEn = ''; toEn(line).then((en) => { if (en && d.me.bio === line) { d.me.bioEn = en; save(); } });
}
// 🙈 what I keep off my profile: a whole group at a time, or everything; unlike a ruby lock, nobody can pay to see it
const HIDE = [['all', '프로필 전체'], ['pics', '사진'], ['about', '소개'], ['info', '신상'], ['hobby', '취미']];
const hid = (d, k) => !!d.me.hide?.all || !!d.me.hide?.[k];
// how much of my profile is filled in: 0 to 1; a fuller profile gets liked a little more often
function fullness(d) {
    // weighted: a photo and a few answers count far more than the eighth small info field
    const m = d.me, i = m.info ?? {}, h = (k) => hid(d, k), n = h('info') ? 0 : INFO.filter(([k]) => i[k]).length;
    const got = [[.25, !h('pics') && (m.pics ?? []).length ? 1 : 0], [.1, !h('about') && m.bio ? 1 : 0], [.1, !h('about') && m.more ? 1 : 0], [.15, !h('about') ? Math.min(2, (m.qa ?? []).filter((x) => x?.a).length) / 2 : 0], [.1, Math.min(3, (m.tags ?? []).length) / 3], [.05, m.wish ? 1 : 0], [.15, h('info') ? 0 : ((m.height ? 1 : 0) + (m.job ? 1 : 0) + Math.min(6, n)) / 8], [.1, !h('hobby') && (m.hobbies ?? []).length >= 3 ? 1 : 0]];
    const f = m.auto ? .5 - .08 * HIDE.slice(1).filter(([k]) => h(k)).length : got.reduce((a, [w, v]) => a + w * v, 0);
    return m.hide?.all ? f * .3 : f;
}
// what the men I met in person said about me afterwards, newest first
const ratedMe = (d) => Object.values(d.people ?? {}).filter((p) => p.rated).sort((a, b) => (b.rated.at ?? 0) - (a.rated.at ?? 0)).map((p) => ({ who: p.name, ...p.rated }));
const ratedAvg = (d) => { const r = ratedMe(d); return r.length ? Math.round((r.reduce((n, x) => n + x.n, 0) / r.length) * 10) / 10 : 0; };
// 🌏 how the men come out, whatever the world's own culture: names, looks and manner of that style
const ORIGIN = [['', '세계관대로', ''], ['kr', '한국', 'Korean'], ['jp', '일본', 'Japanese'], ['cn', '중화권', 'Chinese, Taiwanese or Hong Kong'], ['us', '미국', 'American'], ['eu', '유럽', 'European'], ['mix', '다국적', 'of mixed nationalities, a different background for each']];
const originLine = () => { const o = ORIGIN.find((x) => x[0] === cfg().origin)?.[2]; return o ? `\nWhatever the setting's own culture, the men are ${o}: their names, looks, manner and way of texting are of that style, fitted into this world.` : ''; };
const WEALTH = [['broke', '빈털터리'], ['modest', '평범'], ['comfortable', '넉넉'], ['rich', '부자'], ['loaded', '재벌급']];
const ko = (k) => [...ATTR, ...WEALTH].find((x) => x[0] === k)?.[1] ?? k;
const keys = (list) => list.map((x) => x[0]);

const DEFAULT_PROMPT = `Texting style on Fling:
- Both of them downloaded Fling on purpose, and he matched because he is interested. It shows: he keeps the chat going, is curious about them and does not play hard to get or act above it all. Interested, not servile: he has his own day, opinions and taste, disagrees, teases back, and never grovels, over-apologises or promises how well he will treat them.
- His interest comes out the way his own nature would: the confident one is direct, the shy one is clumsy and a beat late, the proud one is obvious while pretending not to be. No two men text alike; his own texting habits, given above, come before anything general here.
- It sounds like two strangers getting to know each other: the day he is having, food, work, something on their profile, a dumb joke, a tangent about himself. He talks about his own life as much as he asks about theirs. Not every text flirts.
- Real texting rhythm: one thought per bubble, most bubbles a few words to one short line; fragments, dropped subjects, no full stop closing a bubble. Some turns are only a reaction, some a statement with no question. One question a turn at most, and no "this or that?" menu turn after turn.
- He answers what they said instead of reviewing it: he never grades or describes their message ("wow, bold", "I like how direct you are", "nice way to put it"), never repeats their words back to open his reply, never opens with the same interjection ("oh, ...") out of habit, and does not agree with everything.
- He does not hammer one joke: a bit from his profile or an earlier text may come back once as a callback, not in every message.
- Funny beats smooth; specific beats generic. No stock compliments ("charming", "sexy", "my type"), no pickup lines, no innuendo wordplay, no salesman or host voice, no try-hard older-man voice.
- Attraction has timing. At first it shows as attention, teasing and wanting to keep talking; it turns openly physical once the two have warmed up or once they go there first, and then he says it plainly, like a person, not like ad copy.
- When they go quiet he notices: a double text, wondering if he said something wrong, sulky, jealous or openly annoyed, depending on who he is.
- Besides words he may send rubies, put up a mission, send a photo or ask to meet, as suits who he is and the moment.
- No narration, no actions in asterisks.
- He stays inside what a stranger on a dating app could know.`;
// earlier defaults that were saved into settings as they were; they now follow the current default again
const OLD_PROMPTS = [`Texting style on Fling:
- Fling is a dating app and he knows exactly why both of them are here. He matched because he wants them, and he is courting: he pursues, he makes the effort, he tries to win them over. No playing hard to get, no acting cool or uninterested, no making them do the chasing.
- He courts the way his own nature would: the confident one pushes boldly, the shy one tries clumsily and gets flustered, the proud one is obvious while pretending not to be, the lonely one cannot hide how much this matters to him. Whatever his type, the interest shows.
- He goes after them with more than words: sends rubies as a sweetener, puts up missions, sends photos of himself and his day, asks to meet, keeps the chat going on his own.
- Now and then he rambles on his own: how lonely the evenings get, how long it has been since anyone texted him like this, an awkward pitch for himself ("I can cook, for the record"). A little of this goes a long way; it fits his character or it does not come up.
- When they go quiet he does not shrug it off: he double-texts, worries he said something wrong, gets anxious, sulky, jealous or openly annoyed, depending on who he is.
- He texts like a real person of his age in this world, not like a romance hero or a pickup artist. Funny beats smooth; specific beats generic. He picks up on something real from their profile or last text, asks things he wants to know, teases, laughs at himself, makes callbacks.
- No canned lines: no stock compliments about looks or "sexy", no pickup lines, no cheesy wordplay, no try-hard older-man voice (in Korean, the cringe 영포티/아재 tone: forced compliments, ^^ and ~~ everywhere, ㅎㅎ after every line, lecturing).
- Short, natural texts, the way people really type: one-liners, fragments, a double text, the odd slang. No narration, no actions in asterisks.
- He stays inside what a stranger on a dating app could know.`, `\`Texting style on Fling:
- Everyone on Fling downloaded it on purpose, to meet someone. Wanting someone, flirting and saying what you want are normal here and never cheap; nobody looks down on the other for it.
- He wants this to go well and shows his good side; he does not play hard to get, act superior or turn cold or rude without a real reason. He is still his own person, with his own day, opinions and moods.
- He texts like a real person of his age in this world who is good at texting, not like a romance hero or a pickup artist. Funny beats smooth; specific beats generic. He picks up on something real from their profile or their last text, asks things he actually wants to know, jokes, teases, laughs at himself, makes callbacks to earlier texts.
- No canned lines. No stock compliments about looks or "sexy", no "you're my type", no pickup lines, no cheesy wordplay, no try-hard older-man texting voice (in Korean, the cringe 영포티/아재 tone: forced compliments, ^^ and ~~ everywhere, ㅎㅎ after every line, lecturing). A compliment, when it comes, is specific and a little unexpected.
- Being bold is fine, and saying what he wants plainly is fine, but with timing: how forward he gets follows how well the two are getting on. At first it shows as playful teasing and curiosity; it gets more open and direct as the liking grows.
- Short, natural texts, the way people really type: one-liners, fragments, the odd slang. No narration, no actions in asterisks.
- He leads as often as he follows: asks, teases, suggests, makes a move.
- He stays inside what a stranger on a dating app could know.\``, `Texting style on Fling:
- Everyone on Fling downloaded it on purpose, to meet someone. Wanting someone, flirting and saying what you want are normal here and never cheap; nobody looks down on the other for it.
- He wants this to go well. Like anyone texting a match they are curious about, he is warm, attentive and shows his good side; he does not play hard to get, act superior or turn cold or rude without a real reason.
- He is still his own person, with his own day, opinions and moods: not a pushover, and not someone who agrees with everything.
- Short, natural texts, the way people really type. No narration, no actions in asterisks.
- He leads as often as he follows: asks, teases, suggests, makes a move.
- He stays inside what a stranger on a dating app could know.`, 'Texting style on Fling:\n- Fling is an adults-only dating app and nobody is here to be polite. People flirt openly, tease, push, brag, test each other; some want a fling tonight, some want attention or money, a few want something real.\n- He is a person with his own day, wants and moods. He does not exist to please the user and is not easily won.\n- Short, natural texts, the way people really type: slang, bluntness, innuendo where it suits him. No narration, no actions in asterisks.\n- He leads as often as he follows: makes a move, dares, changes the subject, sometimes replies late or dryly.\n- He stays inside what a stranger on a dating app could know.', 'Texting style on Fling:\n- He is a person with his own day, work and moods. He does not exist to please the user and is not easily won.\n- Short, natural texts, the way people really type. No narration, no actions in asterisks.\n- He leads as often as he follows: asks, teases, changes the subject, sometimes replies late or dryly.\n- He stays inside what a stranger on a dating app could know.'];
// an empty prompt means "the default", so a better default reaches everyone who never changed it
const DEFAULTS = { orient: false, boardN: 8, boardC: 8, cmtOpen: false, alone: false, aloneLv: 'firm', aloneDepth: 1, bfun: ['tea', 'funny'], play: 'normal', block: true, flaw: 'some', surfy: 'normal', guests: 'some', nopicArt: true, hideDate: true, hotCut: 40, jaduCmt: true, origin: '', aux: '', lang: '한국어', tone: 'normal', extra: '', tr: 'off', chatN: 6, prompt: '', peek: 'some', ping: true, leave: true, welcome: false, wait: 'short', eventAt: 50, place: 'center', clock: 'app', font: '', fontName: '', useCard: true, heat: 5, autopic: false, see: true, crossed: false, solo: false, judgeLv: 'normal', mood: {} };
const MOOD0 = { fwd: 'normal', hard: 'normal', len: 'normal', speech: 'auto', emoji: 'some', swear: 'some' };
const PEEK = { off: 0, some: .06, often: .18 };
// a phone check needs someone worth hiding, and after one it stays quiet for a while
const PEEK_LIKE = 30, PEEK_GAP = 20;
// the overall heat of the app; goes into every Fling call, followed by the user's own extra instructions
const TONES = { mild: ['순한맛', 'Overall tone: light and sweet. Everyone is kind and polite; flirting stays playful and gentle.'], normal: ['보통', 'Overall tone: easygoing, adult and flirty. People are friendly and want to be liked, and are relaxed about attraction; nobody is rude, and nobody is stiff, formal or salesy either.'], hot: ['매운맛', 'Overall tone: bold and cheeky. People flirt hard, tease with some bite, say what they want outright and do not soften it, though they still want the other person to like them.'], wild: ['미친맛', 'Overall tone: unhinged. The boldest and worst of an adults-only app with no moderation: filthy mouths, shameless propositions, cruelty, obsession, chaos. Nobody behaves and nothing is toned down.'] };

// the finer dials of the mood: what each choice tells the AI (English) and what the screen calls it (Korean)
const MOODS = {
    fwd: ['적극성', { shy: ['소극적', 'He is slow to make a move and waits to be drawn out.'], normal: ['보통', ''], bold: ['적극적', 'He makes moves readily and says what he wants.'], wild: ['저돌적', 'He comes on strong and fast, pushes for more and ignores hints.'] }],
    hard: ['호감 난이도', { easy: ['쉬움', 'He warms up easily: a decent message earns 2 or 3.'], normal: ['보통', 'Liking builds slowly, over many exchanges, the way it does between strangers: an ordinary friendly message earns 0 or 1, a really good one 2, and 3 is rare.'], hard: ['까다로움', 'Be hard to win: most messages are 0, a good one 1.'], brutal: ['극악', 'He is very hard to win: most messages earn 0, a good one 1, and a small misstep costs 2 or more.'] }],
    len: ['답장 길이', { short: ['짧게', 'one or two very short texts'], normal: ['보통', 'one to three short texts'], long: ['길게', 'two to four texts, some of them a few sentences long'] }],
    speech: ['말투', { auto: ['성격대로', ''], banmal: ['반말', 'He texts in casual speech (banmal).'], formal: ['존댓말', 'He texts in polite speech (jondaetmal).'] }],
    emoji: ['이모지', { none: ['안 씀', 'He never uses emoji or emoticons.'], some: ['가끔', ''], lots: ['많이', 'He uses emoji and emoticons freely.'] }],
    swear: ['욕설', { none: ['없음', 'No profanity.'], some: ['가끔', ''], lots: ['거침없이', 'He swears freely.'] }],
};
const HEAT = [[0, 'No sexual content and no innuendo at all; everything stays chaste.'], [3, 'Sexual tension stays light: an occasional innuendo, nothing stated outright.'], [6, 'Flirting is open and sexual interest is normal here, but it builds: strangers start with banter, and it comes out as two people click.'], [8, 'People here are openly horny: sexual interest is stated plainly and often, and propositions are common.'], [10, 'Desire runs everything here: nearly everyone is blatantly, shamelessly horny, says so outright and steers every exchange that way.']];
const heatLine = () => { const h = clamp(Math.round(Number(cfg().heat)) || 0, 0, 10); return `Heat ${h}/10. ${HEAT.find(([n]) => h <= n)[1]}`; };
// the most one message can win him over: small steps unless the user chose an easy man
// 🎮 how I want to play Fling: a fling (fast, easy, many at once), the usual back-and-forth, or something serious (slow, picky, one at a time)
const PLAY = {
    fun: ['🔥 불장난', { odds: 1.35, start: 6, cap: 2, date: .7 }, 'Fling here is for fun and flings: you flirt fast, are happy to meet soon, and do not expect exclusivity; the user seeing other people is normal and does not bother you. Only real rudeness or harassment turns you off.'],
    normal: ['💘 보통', { odds: 1, start: 0, cap: 0, date: 1 }, ''],
    serious: ['💍 진지', { odds: .75, start: -3, cap: -1, date: 1.2 }, 'You are on Fling for something real: you take your time, value consistency and effort, and rushing, neediness or careless texting quickly puts you off.'],
};
const play = () => PLAY[cfg().play]?.[1] ?? PLAY.normal[1];
// 🃏 not every nice profile is a nice man: how many of the new men hide a real flaw that only shows once you talk
const FLAW = {
    few: ['적게', 'Now and then (about one man in ten)'],
    some: ['가끔', 'About one man in five'],
    many: ['자주', 'About one man in three'],
};
const flawLine = () => `${(FLAW[cfg().flaw] ?? FLAW.some)[1]} hides a real flaw behind a perfectly nice profile — a ghoster, a love-bomber who cools fast, hot and cold, a player juggling several, a liar about his job, age or height, secretly taken, cheap, controlling, jealous, quick-tempered or just boring once you talk. Write it into his "core" (his hidden notes) so it shows over time in how he texts, never on the card itself.`;
// 🌊 who you get on Surf, the lawless random chat
const SURFY = {
    mild: ['순하게', 'Most are bored, awkward, nosy or flirty; some are rude and leave; a few are sincere.'],
    normal: ['보통', 'Hardly anyone there is decent. Most are foul-mouthed, horny, drunk, bored, trolling, creepy, unhinged, preachy, running a scam or spoiling for a fight, and they open with whatever is on their mind, however outrageous; some start sweet and turn on a dime — needy, nasty or creepy — once they do not get what they want; one in ten is disarmingly sincere.'],
    wild: ['막장', 'It is the bottom of the internet. Nearly everyone is trash: misogynists, scammers, love-bombers who flip into rage the moment they are turned down, men who are charming for three lines and then switch to vile, entitled or unhinged, trolls who only want a reaction. Decency is the rare surprise.'],
};
// 🎪 odd guests on Surf: who the stranger is gets rolled here, so each chat is its own surprise
const GUESTS = {
    bot: '👻 유령계',
    married: ['💍 유부남', 'He is married (or long taken) and on Surf behind his partner\'s back. He plays single, but it slips: "my wife— my friend", a ring he forgot to take off in a photo, going quiet when someone at home calls, texting only at odd hours, begging her to keep it secret. Caught out, he turns defensive, pathetic or brazen.'],
    player: ['🎭 바람둥이', 'He is a player working several women at once: smooth copy-paste lines and compliments that would fit anyone, now and then he calls her by the wrong name or answers a text meant for someone else, and he keeps pushing to move to another app or meet tonight.'],
    gigolo: ['💸 제비', 'He is a sweet-talking gigolo after rubies (Fling\'s currency): pretty words, needy and flattering, then he asks her to send rubies with sob stories or cute begging ("just 50, I\'ll pay you back with a date"), thanks her lavishly when she does and soon asks again; refused, he sulks, guilt-trips or leaves. He never sends rubies himself.'],
    influencer: ['📣 인플루언서', 'He is a self-styled influencer who is really here to promote himself: he slips his channel, follower count, a group-buy link, a discount code or his new product into everything, asks her to follow, like and share, and treats the chat as content ("can I post this convo?").'],
    stalker: '👀 스토커',
    known: '😳 아는 사람',
};
const GUEST_RATE = { off: 0, some: .35, often: .65 };
// someone from the main story who could turn up: the partner, else the main character; none in a 🔌 world of its own
function knownOf(d) {
    if (cfg().solo) return null;
    const c = ctx(), ch = c.characters?.[c.characterId], name = (relOn(d) && d.rel?.has ? relWho(d) : '') || ch?.name || ''; if (!name) return null;
    const card = ch && ch.name === name ? cut(`${ch.description ?? ''} ${ch.personality ?? ''}`.replace(/\s+/g, ' '), 700) : '';
    return { name, card, partner: relOn(d) && !!d.rel?.has && name === relWho(d) };
}
function rollGuest(d) {
    if (Math.random() >= (GUEST_RATE[cfg().guests ?? 'some'] ?? .35)) return '';
    const pool = ['bot', 'bot', 'married', 'married', 'player', 'player', 'gigolo', 'gigolo', 'influencer', 'influencer', 'stalker', ...(knownOf(d) ? ['known'] : [])];
    if (d.stalker && !d.stalker.off) pool.push('stalker', 'stalker'); else if (d.stalker?.off) pool.splice(pool.indexOf('stalker'), 1);
    return pool[Math.floor(Math.random() * pool.length)];
}
// the last stretch of the main story, for a stalker who knows too much
const storyPeek = (n = 6) => (cfg().solo ? '' : (ctx().chat ?? []).filter((m) => !m.is_system).slice(-n).map((m) => `${m.name}: ${cut(String(m.mes ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), 260)}`).join('\n'));
// 👀 the man who has latched onto me: on Surf, under my posts, in my notes
function stalkerLine(d, place = 'surf') {
    const s = d.stalker, u = myName(), peek = storyPeek(); if (!s && place !== 'surf') return '';
    const who = s ? `He is "${s.h}", the man who has latched onto ${u} on Fling (${s.core}). ${place === 'surf' ? `This is not the first time: you have crossed paths ${s.n} time${s.n > 1 ? 's' : ''} already, and he recognizes ${u} at once, by how they type, and lets them know it ("we meet again", "I knew it was you").` : ''}` : `He is a stalker: he has fixated on the stranger and will not let go, sweet and polite on the surface and deeply unsettling underneath.`;
    return `${who} He turns up wherever ${u} is on Fling — Surf, their posts, their notes — and acts as if they share something. ${peek ? `He knows things about ${u}'s offline life he should not know. From what he has watched, he knows this much of their life lately:\n${peek}\nHe drops one such detail now and then, casually, as if it were nothing — where they were, who they were with, what they wore or said — never all at once, and never explains how he knows.` : 'He hints that he knows more about them than he should, and never explains how.'} Creepy, never violent; no threats spelled out.`;
}
function guestLine(d, b) {
    const k = b?.kind; if (!k || k === 'bot') return '';
    if (k === 'stalker') return stalkerLine(d, 'surf');
    if (k === 'known') {
        const x = b.known ?? knownOf(d); if (!x) return '';
        return `You are not a random stranger: you are ${x.name}, someone from ${myName()}'s own life in the main story${x.partner ? ` — their partner` : ''}.${x.card ? ` Who you are: ${x.card}` : ''} You are on Surf anonymously yourself, for your own reasons, and at first you do not know the stranger is ${myName()}. As the chat goes on, tells pile up (a phrase, a habit, a detail of their life you know) and it dawns on you: "…wait. Is that you? What are you doing here?!" Let it land when it fits, never in your first texts; once you know, say so and set "knows": true. React as ${x.name} truly would${x.partner ? ': you are their partner and just found them on a dating app\'s random chat' : ''}.`;
    }
    return (GUESTS[k] ?? [])[1] ?? '';
}
// 👻 a ghost account is a bot: canned spam, no call; after a few lines it is banned
const BOT_SPAM = {
    ko: [['ㅎㅇ 혼자예요?ㅎㅎ', '프로필 보고 연락드려요^^ 여기선 대화가 잘 끊겨서요 ▶ fIing-chat.♡'], ['오빠 나 기억나?ㅋㅋ', '아 아닌가 ㅎㅎ 그냥 대화해요~ 여기로 와요 ▶ ★1:1 무료★'], ['안녕하세요 투자에 관심 있으세요?', '하루 30분으로 월 300 만드는 리딩방 ▶ 오늘만 무료 입장'], ['심심하면 영상통화 할래요?ㅎ', '여긴 앱이 이상해서… 제 번호로 문자 주세요 010-****-****']],
    en: [['hey u alone? lol', 'saw ur profile :) this app keeps cutting out, chat with me here ▶ fIing-chat.xyz'], ['hiii do u remember me?? haha', 'nvm lol just talk to me here ▶ FREE 1:1 ★'], ['Hello are you interested in investing?', 'Make $3000 a month in 30 minutes a day ▶ free entry today only'], ['bored? wanna video call', 'app is weird here… text me on my number +1 ***-****']],
    again: { ko: ['ㅎㅎ 네 ㅎㅎ 여기서 얘기해요 ▶ fIing-chat.♡', '답장 감사해요^^ 링크 눌러 주세요~', '저 기다릴게요~♡ ▶ ★무료★'], en: ['haha yes :) talk to me here ▶ fIing-chat.xyz', 'thx for replying :) click the link~', 'ill be waiting ♡ ▶ ★FREE★'] },
};
const botLang = () => (outLang() === 'Korean' ? 'ko' : 'en');
async function botReply(key) {
    const d = data(), b = blindOf(d, key); if (!b || b.gone) return;
    const L = BOT_SPAM.again[botLang()]; b.n = (b.n ?? 0) + 1; b.ask = '';
    b.msgs.push(await seen(L[(b.n - 1) % L.length]));
    if (b.n >= 2) { b.gone = true; b.msgs.push({ sys: true, t: '🚫 이 계정은 스팸으로 신고되어 이용이 정지되었어요 · 알고 보니 👻 유령계였어요' }); }
    save(); render();
}
const likeCap = () => Math.max(1, (({ easy: 5, normal: 3, hard: 2, brutal: 2 })[cfg().mood.hard] ?? 3) + play().cap);
// 🐢 the closer he gets to wanting to meet, the less one message can move him, so a date never comes in a rush
const capOf = (p) => { const base = likeCap(), loose = cfg().play === 'fun' || cfg().mood?.hard === 'easy' ? 1 : 0; return Math.max(1, Math.min(base, (p.like >= evAt() - 8 ? 1 : p.like >= 30 ? 2 : base) + loose)); };
// the like level where he wants to meet in person, moved by how I play
const evAt = () => clamp(Math.round((Number(cfg().eventAt) || 50) * play().date), 15, 100);
// 📅 meeting in person is not on the table until he likes me most of the way to the event; a Tonight Only room is the exception
const dateAt = () => Math.round(evAt() * .8);
const canDate = (p) => !!p.night || p.status === 'story' || p.like >= dateAt();
const moodLine = (k) => MOODS[k][1][cfg().mood[k]]?.[1] ?? '';
// 🗨 how men of his age really type in Korean; only when the texts come out in Korean
function koVoice(p) {
    if (trOn() || !isKo(cfg().lang)) return '';
    const a = Number(p.age) || 30, sp = cfg().mood.speech === 'auto';
    const age = a < 28 ? 'At his age he types fast and loose: short bursts, clipped endings and light misspellings on purpose (넹, 그니까, 아 진짜?, ㄱㄱ, ㅇㅇ), ㅋㅋ freely, hardly any punctuation.'
        : a < 38 ? 'At his age he types clean but relaxed: short plain sentences, ㅋㅋ where something is funny, an occasional 아 or 음, little punctuation, nothing cutesy.'
            : 'At his age he types plain and dry: short complete sentences, few or no laughter marks, never cutesy and never lecturing; his humour is deadpan.';
    return `In Korean, he types the way Korean men really type in a messenger (in a world without phones, the same closeness in that world's short notes). ${age}${sp ? ' Strangers usually start in light 해요체 and slip into 반말 once one of them suggests it or it just happens; a few men are 반말 from the first text.' : ''} Never: "오," at the start of texts, "~네요 ㅎㅎ" endings one after another, ^^ or ~~ or "~해 드릴게요" service speech.`;
}
// 🌱 where the two stand, so that he paces himself instead of starting at full heat
function stageLine(p, d) {
    const u = myName(), n = p.msgs.filter((m) => !m.sys).length, fast = Number(cfg().heat) >= 8 || cfg().tone === 'wild' || p.night || (p.wish === 'hot' && d.me.wish === 'hot');
    if (p.status === 'story' || p.afterDate || p.like >= evAt()) return `You and ${u} are comfortable with each other by now: inside jokes, plain talk, and wanting them is said out loud.`;
    if (n < 8) return `You and ${u} have only just started talking: keep it light and curious, like the first minutes with a stranger you find interesting.${fast ? '' : ` Nothing about bodies or bed from your side yet; if ${u} goes there first, you meet it without outdoing it.`}`;
    return `You and ${u} are warming up: you know a little about each other now, teasing comes easier and the flirting is more open than at the start.`;
}
const moodText = () => ['fwd', 'speech', 'emoji', 'swear'].map(moodLine).filter(Boolean).join(' ');
// things that can be sent besides words; the AI reads them as a bracketed note
const KIND = { photo: ['📷', 'a photo'], video: ['🎬', 'a video'], location: ['📍', 'a location'], date: ['📅', 'a proposal to meet'], char: ['👤', 'the profile of someone they know'], album: ['🔐', 'a private photo meant only for them'] };
const aiText = (kind, t) => `[sent ${KIND[kind][1]}: ${t}]`;
// my silence, told to him as it is: he notices and reacts
const SKIP = { read: ['👀 읽씹 · 몇 시간째 답 안 함', '[read your last message and left it unanswered for hours]'], day: ['⏭ 하루가 지났어요', '[a whole day has passed without a word from them]'] };
const quiet = (p) => p.msgs.filter((m) => !m.sys).at(-1)?.kind === 'skip';
const FONTS = [['', '온글잎 박다현체'], ['theme', '테마 글꼴'], ['Pretendard', '프리텐다드'], ['Gowun Dodum', '고운돋움'], ['Nanum Gothic', '나눔고딕'], ['Noto Serif KR', '노토 세리프'], ['Jua', '주아'], ['Gaegu', '개구']];
// on Fling you can go by another name; the men only ever learn that one
const myName = () => data(false)?.me?.name?.trim() || ctx().name1;
// 🎭 alias: the Fling name is openly a made-up one; the men know that much and never learn the real name
const aliasOn = (d) => !!d?.me?.alias && !!d.me.name?.trim();
// with a Fling name set, the story's own name never goes out: wherever it would, the Fling name goes instead
function veil(text) {
    const real = String(ctx().name1 ?? '').trim(), my = myName(); let t = String(text ?? '').replace(/\{\{user\}\}|<USER>/gi, my);
    if (real.length < 2 || my === real) return t;
    // only where the name stands on its own: "Lin" must not turn up inside "Fling"; a persona still called "User" is matched as written, so "the user" stays
    const hold = '\u0001', rx = (x) => new RegExp(`(^|[^A-Za-z0-9])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`, /^user$/i.test(x) ? 'g' : 'gi');
    return t.replace(rx(my), (_, a) => a + hold).replace(rx(real), (_, a) => a + my).split(hold).join(my);
}

function cfg() {
    const s = ctx().extensionSettings, old = !!s[KEY] && !s[KEY].ver, had = !!s[KEY]; s[KEY] ??= {};
    // the "which world?" question is for a fresh install only; whoever already uses Fling keeps going as before
    if (s[KEY].worldPicked === undefined) s[KEY].worldPicked = had;
    if (old) { if (s[KEY].tone === 'hot') s[KEY].tone = 'normal'; if (s[KEY].mood?.hard === 'hard') s[KEY].mood.hard = 'normal'; }
    s[KEY].ver = 2; for (const k of Object.keys(DEFAULTS)) s[KEY][k] ??= DEFAULTS[k]; s[KEY].mood = { ...MOOD0, ...s[KEY].mood };
    // the board got busier: whoever still had the old six posts and six comments moves up to the new eight
    if (!s[KEY].bv) { if (s[KEY].boardN === 6) s[KEY].boardN = 8; if (s[KEY].boardC === 6) s[KEY].boardC = 8; s[KEY].bv = 1; }
    if (s[KEY].prompt && [DEFAULT_PROMPT, ...OLD_PROMPTS].includes(s[KEY].prompt.replace(/\bFate\b/g, 'Fling'))) s[KEY].prompt = '';
    return s[KEY];
}
const promptOf = () => String(cfg().prompt ?? '').trim() || DEFAULT_PROMPT;
const saveCfg = () => ctx().saveSettingsDebounced?.();
// this chat's Fling: every chat is its own world, so it has its own people
function data(create = true) {
    const c = ctx(); if (!c.chatId || !c.chatMetadata) return null;
    if (!c.chatMetadata[KEY] && !create) return null;
    const d = (c.chatMetadata[KEY] ??= {});
    d.me ??= { bio: '', tags: [], wealth: '' }; d.want ??= { ages: [], on: [], off: [] }; d.taste ??= {}; d.deck ??= []; d.people ??= {}; d.app ??= null;
    d.rubies ??= 20; d.posts ??= []; d.board ??= [];
    // ♡ became 🔖 save (what the chat rooms remember) plus an upvote
    if (!d.bv2) { for (const b of [...d.board, ...(d.boardLog ?? [])]) if (b.liked) { b.saved = true; b.up = 1; delete b.liked; } d.bv2 = 1; } d.mine ??= []; d.royal ??= ''; d.surf ??= null; d.tickets ??= 0;
    return d;
}
const save = () => { try { const d = data(false); if (d) stamp(d); ctx().saveMetadataDebounced?.(); } catch (e) { /* saved with the next message */ } };

const turnNo = () => (ctx().chat ?? []).filter((m) => !m.is_user && !m.is_system).length;
// ---------- 🕒 time: real time, or Fling's own clock that moves a little with every swipe, text and story turn ----------
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const rnd = (a, b) => a + Math.random() * (b - a);
function now(d = data(false)) { if (cfg().clock === 'real' || !d) return Date.now(); return (d.clock ??= Date.now()); }
function tick(d, a, b) { if (d && cfg().clock !== 'real') d.clock = now(d) + Math.round(rnd(a, b) * MIN); }
// every message keeps the time it was sent (w), stamped when it is saved
function stamp(d) { const t = now(d); for (const list of [...Object.values(d.people ?? {}).map((x) => x.msgs), ...Object.values(d.notes ?? {}).map((x) => x.msgs), d.surf?.msgs]) for (const m of list ?? []) m.w ??= t; }
const durEn = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? `${m} minutes` : m < 1440 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`; };
const durKo = (ms) => { const m = Math.round(ms / MIN); return m < 1 ? '방금' : m < 60 ? `${m}분` : m < 1440 ? `${Math.floor(m / 60)}시간` : `${Math.floor(m / 1440)}일`; };
// 🕒 every AI call knows what time it is on Fling, so a 3 a.m. text reads like one
const partEn = (h) => (h < 5 ? 'the middle of the night' : h < 9 ? 'early morning' : h < 12 ? 'morning' : h < 14 ? 'around lunch' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'late at night');
const timeLine = () => { const x = new Date(now(data(false))), h = x.getHours(); return `The time right now on Fling: ${h % 12 || 12}:${String(x.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}, ${partEn(h)}. People text, sleep, work and go out by it, and say so when it matters (a late-night text reads differently from a lunch-break one); never mention the time for no reason.`; };
// a chat list's one-line preview, the way messengers show what was sent: words as they are, anything else by its kind
const PREV = { photo: '📷 사진', video: '🎬 동영상', album: '🔐 비밀 사진', location: '📍 위치', date: '📅 만나자는 약속', char: '👤 캐릭터' };
const preview = (m) => (!m ? '' : m.sys ? m.t : `${m.me ? '나: ' : ''}${PREV[m.kind] ? `${PREV[m.kind]}${sh(m) && m.kind !== 'date' ? ` · ${sh(m)}` : ''}` : sh(m)}`);
const agoKo = (ms) => { const t = durKo(ms); return t === '방금' ? t : `${t} 전`; };
const dayKo = (t) => { const x = new Date(t); return `${x.getMonth() + 1}월 ${x.getDate()}일 ${'일월화수목금토'[x.getDay()]}요일`; };
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
// 💬 a few texts in a row land one by one, as if he were typing them, instead of all at once
const stag = {};
function stagger(job, from, msgs) {
    if (msgs.length - from < 2) return;
    const at = []; let t = 0;
    for (let i = from; i < msgs.length; i++) { at.push(t); const m = msgs[i]; t += m.sys ? 350 : clamp(450 + String(sh(m)).length * 30, 650, 2200); }
    const me = stag[job] = { from, t0: Date.now(), at };
    at.forEach((ms, i) => { if (i) setTimeout(() => { if (stag[job] === me && ui.open) render(); }, ms + 30); });
    setTimeout(() => { if (stag[job] === me) { delete stag[job]; if (ui.open) render(); } }, t + 60);
}
const clockKo = (t) => { const x = new Date(t), h = x.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(x.getMinutes()).padStart(2, '0')}`; };
// when he was last on Fling, as his status line shows it
function seenKo(p, d) {
    if (busy(p.id)) return '입력 중…';
    const t = p.seenAt ?? p.msgs.findLast((m) => !m.me && !m.sys)?.w; if (!t) return '';
    const gap = now(d) - t; return gap < 10 * MIN ? '🟢 접속 중' : `${durKo(gap)} 전 접속`;
}
// how long I left his last text waiting, and whether he could see me online meanwhile
function waitNote(p, u) {
    const ms = p.msgs.filter((m) => !m.sys); let i = ms.length - 1; while (i >= 0 && ms[i].me) i--;
    const his = ms[i], first = ms[i + 1]; if (!his?.w || !first?.w) return '';
    const gap = first.w - his.w; if (gap < 30 * MIN) return '';
    return `\n${u} answered your last text after ${durEn(gap)}.${p.sawMe ? ' Meanwhile you could see them online on Fling, active, and still not answering you.' : ''} Take it the way you really would: unbothered, teasing, curious, a little hurt, wondering whether they are busy with other people on Fling, or annoyed.`;
}
// anything I do on Fling shows me as online; a man whose text I read and left sees that
function activeMe(d) {
    d.meOn = now(d);
    if (now(d) - (d.viewAt ?? 0) >= 20 * MIN && Math.random() < .06) { d.viewAt = now(d); visitor(d, 1); }
    for (const x of Object.values(d.people)) if (x.readAt && x.id !== ui.who && !x.msgs.filter((m) => !m.sys).at(-1)?.me) x.sawMe = true;
}
const ui = { open: false, view: 'meet', who: '', prof: false, edit: '', more: false, match: '' };
// what is being waited on, one entry each ('find', 'surf', 'board', 'post', 'bible', or a man's id), so one slow answer never locks the rest
const jobs = new Map(); let jobN = 0;
const busy = (k) => jobs.has(k);
const begin = (k) => { const t = ++jobN; jobs.set(k, t); return t; };
const done = (k, t) => { if (jobs.get(k) === t) jobs.delete(k); };
// an answer that comes back after the chat was changed belongs to no open chat, so it is dropped
const here = () => ctx().chatMetadata?.[KEY] ?? null;   // this chat's Fling data itself: a reloaded, wiped or changed chat has another one
const MOVED = '다른 챗으로 옮겨서 받은 답을 버렸어요';
const still = (cid) => { if (here() !== cid) throw new Error(MOVED); };
// an answer for a man who left the list meanwhile (faded, or I left the room) is dropped without a word
const LEFT = '__left__';
const stillHim = (d, p) => { if (d.people[p.id] !== p) throw new Error(LEFT); };
const oops = (pre, e) => { if (e?.message !== LEFT && e?.message !== STOP) toast(`${pre}${e?.message ?? e}`); };

// ---------- AI: the chosen connection profile, or the main connection; length follows the preset ----------
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('응답이 너무 늦어요')), ms); })]).finally(() => clearTimeout(t)); };
let ownCall = 0;
// ■ stop: every Fling call that is still waiting is dropped at once (a call through a connection profile is aborted too)
const STOP = '중지했어요';
const stoppers = new Set();
function stopAll() {
    for (const f of [...stoppers]) f();   // the story's own generation is left alone: this stops only Fling
    toast('■ 생성을 멈췄어요');
}
// ✎ extra instructions the user wrote for one part of Fling (meet, talk, surf, board) or for one man; they go in English
const NOTE_TAB = { meet: '만나기', talk: '대화', surf: '서핑', board: '게시판' };
const noteFor = (cat, p) => { const n = cfg().notes ?? {}, a = n[cat]?.en || n[cat]?.t, b = p?.noteEn || p?.noteT; return [a ? `Extra instructions from the user for this part of Fling: ${a}` : '', b ? `Extra instructions from the user about ${p.name}: ${b}` : ''].filter(Boolean).join('\n'); };
async function ask(sys, prompt, more = '') {
    const c = ctx(), pid = cfg().aux, svc = c.ConnectionManagerRequestService; ownCall++;
    sys = veil([sys, TIER_NOTE, JADU_NOTE, FIC_NOTE, PIC_NOTE, timeLine(), (TONES[cfg().tone] ?? TONES.normal)[1], heatLine(), String(cfg().extra ?? '').trim(), more].filter(Boolean).join('\n')); prompt = veil(prompt);
    const ac = new AbortController(); let stop; const halt = new Promise((_, no) => { stop = () => { ac.abort(); no(new Error(STOP)); }; }); stoppers.add(stop); halt.catch(() => {});
    if (ui.open) render();
    try {
        const prof = pid && svc ? (c.extensionSettings?.connectionManager?.profiles ?? []).find((p) => p.id === pid) : null;
        if (prof) {
            // the profile's own preset decides length and sampling; only a profile without one borrows the main length
            const max = prof.preset ? undefined : Number(c.chatCompletionSettings?.openai_max_tokens) || undefined;
            const r = await Promise.race([halt, within(svc.sendRequest(pid, [{ role: 'system', content: sys }, { role: 'user', content: prompt }], max, { stream: false, extractData: true, includePreset: !!prof.preset, includeInstruct: !!prof.instruct, signal: ac.signal }), 180000)]);
            return typeof r === 'string' ? r : (r?.content ?? '');
        }
        return await Promise.race([halt, within(c.generateRaw({ systemPrompt: sys, prompt }), 180000)]);
    } finally { ownCall--; stoppers.delete(stop); }
}
const profiles = () => (ctx().extensionSettings?.connectionManager?.profiles ?? []).map((p) => ({ id: p.id, name: p.name ?? p.id }));
// the JSON inside an answer: code fences, chatter around it and trailing commas are tolerated
function jsonOf(text) {
    const t = String(text ?? '').replace(/```(?:json)?/gi, ''), i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i < 0 || j <= i) return null;
    const body = t.slice(i, j + 1);
    for (const x of [body, body.replace(/,\s*([}\]])/g, '$1')]) { try { return lowKeys(JSON.parse(x)); } catch (e) { /* next try */ } }
    return cutJson(t.slice(i));
}
// ✂️ a reply cut off by the preset's length limit: keep every post, comment and card that was finished, close the brackets
// that were still open, and drop the half-written last piece, so a long board page still arrives with what got written
function cutJson(t) {
    const ends = []; for (let k = t.length - 1; k > 0 && ends.length < 300; k--) if (t[k] === '}' || t[k] === ']') ends.push(k);
    for (const e of ends) {
        const head = t.slice(0, e + 1), stack = []; let str = false, esc0 = false;
        for (const ch of head) { if (str) { if (esc0) esc0 = false; else if (ch === '\\') esc0 = true; else if (ch === '"') str = false; continue; } if (ch === '"') str = true; else if (ch === '{' || ch === '[') stack.push(ch); else if (ch === '}' || ch === ']') stack.pop(); }
        if (str || !stack.length) continue;
        const close = stack.reverse().map((c) => (c === '{' ? '}' : ']')).join('');
        try { return lowKeys(JSON.parse(head.replace(/,\s*$/, '') + close)); } catch (e) { /* an earlier end */ }
    }
    return null;
}
// models sometimes miscase a key ("repLies"); every key Fling reads is lower case, so add the lower-case spelling too
function lowKeys(v) {
    if (Array.isArray(v)) { v.forEach(lowKeys); return v; }
    if (v && typeof v === 'object') for (const k of Object.keys(v)) { lowKeys(v[k]); const l = k.toLowerCase(); if (l !== k && !(l in v)) v[l] = v[k]; }
    return v;
}
// a reply cut off mid-JSON still has its texts: pull out every finished string of "say"
function sayOf(text) {
    const m = /"say"\s*:\s*\[([\s\S]*)/.exec(String(text ?? '')); if (!m) return [];
    const out = []; for (const x of m[1].matchAll(/"((?:[^"\\]|\\.)*)"\s*([,\]])/g)) { try { out.push(JSON.parse(`"${x[1]}"`)); } catch (e) { /* broken string */ } if (x[2] === ']') break; }
    return out;
}
const looksJson = (text) => /^\s*(```|\{|\[)/.test(String(text ?? ''));
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

// ---------- 🌐 translation: with it on, the AI writes English and the screen shows the translation ----------
const trOn = () => cfg().tr !== 'off';
const isKo = (l) => !String(l ?? '').trim() || /한국|한글|korean|^\s*(ko|kr)\s*$/i.test(l);
// the language as the AI is told it: by its English name
const langEn = (l) => { const t = String(l ?? '').trim(); return isKo(t) ? 'Korean' : /영어/.test(t) ? 'English' : /일본어|일어/.test(t) ? 'Japanese' : /중국어/.test(t) ? 'Chinese' : /스페인어/.test(t) ? 'Spanish' : /프랑스어|불어/.test(t) ? 'French' : /독일어/.test(t) ? 'German' : t; };
const outLang = () => (trOn() ? 'English' : langEn(cfg().lang));
let trMod = null;
async function tr(text, to) {
    if (!trOn() || !String(text ?? '').trim()) return '';
    try {
        trMod ??= await import('/scripts/extensions/translate/index.js');
        const mine = ctx().extensionSettings?.translate?.target_language, lang = to ?? (mine && mine !== 'en' ? mine : 'ko');
        // "as SillyTavern does" needs SillyTavern's translate settings; without them it falls back to the free one
        const own = cfg().tr !== 'google' && ctx().extensionSettings?.translate?.provider;
        return (await trMod.translate(String(text), lang, own ? null : 'google')) || '';
    } catch (e) { return ''; }
}
// a text the AI wrote: t is what the AI keeps reading, v is what the screen shows
const seen = async (t) => { const v = await tr(t); return v ? { t, v } : { t }; };
// ⚡ many short texts in one translation request (a board page, a comment section) instead of one request each;
// if the joined answer does not split back cleanly, each text is translated on its own as before
const SEP = '\n\n|||\n\n';
async function seenMany(ts) {
    const list = ts.map((t) => String(t ?? '')); if (!trOn() || !list.length) return list.map((t) => ({ t }));
    const out = new Array(list.length).fill(null);
    for (let i = 0; i < list.length;) {
        let j = i, len = 0; while (j < list.length && (j === i || len + list[j].length < 3500)) len += list[j++].length + 8;
        const part = list.slice(i, j), v = part.length > 1 ? await tr(part.join(SEP)) : '';
        const bits = v ? v.split(/\s*\|\s*\|\s*\|\s*/) : [];
        if (bits.length === part.length) part.forEach((t, k) => { out[i + k] = bits[k].trim() ? { t, v: bits[k].trim() } : { t }; });
        i = j;
    }
    return Promise.all(list.map((t, i) => out[i] ?? seen(t)));
}
const sh = (m) => (m?.raw ? m.t : m?.v ?? m?.t) ?? '';
// 🌐 one small button on a translated text: 원문 shows the original, then 번역 translates it again
const trList = [];
const trBtn = (m) => (m && !m.me && !m.kind && m.v && m.t && m.v !== m.t ? `<button class="ft-trb" data-act="tr" data-k="${trList.push(m) - 1}" title="${m.raw ? '다시 번역해서 보기' : '원문 보기'}">${m.raw ? '번역' : '원문'}</button>` : '');
async function reTr(m, b) {
    if (!m.raw) { m.raw = true; save(); return render(); }
    b.disabled = true; b.textContent = '…';
    const v = (await tr(m.t)) || (await toKo(m.t));
    if (v) m.v = v; else toast('번역을 못 했어요');
    delete m.raw; save(); render();
}
const shc = (c, k) => c?.v?.[k] ?? c?.[k] ?? '';

// ---------- 📖 what Fling reads about the world ----------
// the setting digest stands in for the lorebooks; the chat is read only as far as the setting allows
const bookText = (book) => Object.values(book?.entries ?? {}).filter((e) => !e.disable && e.content).map((e) => `## ${e.comment || (e.key ?? []).join(', ')}\n${e.content}`).join('\n');
async function loreAll() {
    const c = ctx(), names = new Set(), ch = c.characters?.[c.characterId];
    if (ch?.data?.extensions?.world) names.add(ch.data.extensions.world);
    if (c.chatMetadata?.world_info) names.add(c.chatMetadata.world_info);
    try { const wi = await import('/scripts/world-info.js'); for (const n of wi.selected_world_info ?? []) names.add(n); } catch (e) { /* only the card's and the chat's books */ }
    let text = ''; for (const n of names) { try { const t = bookText(await c.loadWorldInfo(n)); if (t) text += `${t}\n`; } catch (e) { /* book gone */ } }
    return text;
}
// 📚 the lorebooks as they are, not condensed: everything in them is then known on Fling, secrets included
async function rawBible() {
    const d = data(); if (!d || busy('bible')) return;
    const job = begin('bible'), cid = here(); render();
    try {
        const who = ctx().characters?.[ctx().characterId]?.name ?? 'the main character', t = (await loreAll()).replace(/\{\{char\}\}|<BOT>/gi, who).trim(); still(cid); if (!t) throw new Error('이 챗에 켜져 있는 로어북이 없어요');
        d.bible = t.slice(0, 60000); toast(`📚 로어북을 그대로 가져왔어요 · ${d.bible.length.toLocaleString()}자${t.length > 60000 ? ' (너무 길어 뒤는 잘렸어요)' : ''}`);
    } catch (e) { toast(`못 가져왔어요: ${e?.message ?? e}`); }
    done('bible', job); if (here() === cid) save(); render();
}
// 📚 my own profile, written once from a lorebook: only what I would put on a public dating profile
async function meFromBook() {
    const d = data(), c = ctx(), name = ui.myBook; if (!d || busy('mebook')) return; if (!name) return toast('로어북을 골라 주세요');
    const job = begin('mebook'), cid = here(), u = c.name1; render();
    try {
        const t = bookText(await c.loadWorldInfo(name)); if (!t) throw new Error('읽을 내용이 없어요');
        const persona = String(c.powerUserSettings?.persona_description ?? '').trim();
        const o = jsonOf(await ask('You write one person\'s dating-app profile from story notes. Answer with JSON only, no other text.', `[Notes]\n${t.slice(0, 60000)}\n[/Notes]${persona ? `\n[Persona of ${u}]\n${cut(persona, 3000)}\n[/Persona]` : ''}

${u} is joining Fling, a dating app, and fills in a profile. Write it from what the notes say about ${u}; ignore what is about other people or the plot. It is what ${u} would put on a public dating profile: looks, work, tastes, manner. Leave out secrets, hidden identities, private history, wounds and anything ${u} would not tell a stranger. Where the notes say nothing, pick what fits ${u} or leave it empty.
JSON: {"bio_ko":"one short, offhand profile line in Korean","bio_en":"the same line in English","more_ko":"two or three sentences of self-introduction in Korean: age, work, looks, what they like","more_en":"the same in English","job_ko":"job in a few Korean words","job_en":"the same in English","height":cm as a number or null,"tags":[up to five of: ${keys(TRAITS).join(', ')}],"looks":[only what the notes say outright about their looks, up to three of: ${keys(LOOKS).join(', ')}],"wealth":"${keys(WEALTH).join('|')} or empty","hobbies":[up to six of: ${keys(HOBBY).join(', ')}],"info":{${INFO.map(([k, , opts]) => `"${k}":"${keys(opts).join('|')} or empty"`).join(',')}}}`));
        still(cid); if (!o) throw new Error('답을 못 읽었어요');
        const pick = (v, pool, n) => (Array.isArray(v) ? v : []).map((x) => String(x).toLowerCase().trim()).filter((x, i, a) => pool.includes(x) && a.indexOf(x) === i).slice(0, n), low = (v) => String(v ?? '').toLowerCase().trim(), m = d.me;
        m.bio = line1(o.bio_ko || o.bio_en).slice(0, 200); m.bioEn = line1(o.bio_en).slice(0, 300); m.more = String(o.more_ko || o.more_en || '').trim().slice(0, 1000); m.moreEn = String(o.more_en ?? '').trim().slice(0, 1500); m.job = line1(o.job_ko || o.job_en).slice(0, 200); m.jobEn = line1(o.job_en).slice(0, 200);
        m.height = clamp(Math.round(Number(o.height)) || 0, 0, 230) || 0; m.tags = [...pick(o.tags, keys(TRAITS), 5), ...pick(o.looks, keys(LOOKS), 3)]; m.wealth = keys(WEALTH).includes(low(o.wealth)) ? low(o.wealth) : ''; m.hobbies = pick(o.hobbies, keys(HOBBY), 8);
        m.info = Object.fromEntries(INFO.map(([k, , opts]) => [k, keys(opts).includes(low(o.info?.[k])) ? low(o.info[k]) : '']).filter(([, v]) => v)); delete m.auto;
        ui.edit = ''; toast('📚 로어북으로 프로필을 채웠어요. 고칠 곳은 직접 고쳐 주세요');
    } catch (e) { toast(`못 만들었어요: ${e?.message ?? e}`); }
    done('mebook', job); if (here() === cid) { save(); setStory(); } render();
}
async function makeBible() {
    const c = ctx(), d = data(); if (!d || busy('bible')) return;
    const job = begin('bible'), cid = here(); render();
    try {
        const ch = c.characters?.[c.characterId];
        const text = `${ch ? `## Main character card: ${ch.name}\n${ch.description ?? ''}\n${ch.scenario ?? ''}\n` : ''}${await loreAll()}`;
        if (!text.trim()) throw new Error('읽을 로어북이나 카드가 없어요');
        const res = await ask('You condense world notes into a short setting digest. Plain text only.', `[Lorebook]\n${text.slice(0, 80000)}\n[/Lorebook]\n\nWrite a setting digest that a dating app living inside this world needs, in English, under 350 words: era and place; how society is ordered (classes, factions, laws on courtship); how people send messages and meet; money and what counts as poor or rich; common jobs; how names sound; notable places to meet; anything dangerous or forbidden. Facts only, no story.\nWrite only what an ordinary stranger living there would know. Where the notes hold a secret, a twist, a hidden identity, a private history or anything about the main characters' personal lives, leave it out completely; do not hint that something was left out.`);
        still(cid); if (!String(res ?? '').trim()) throw new Error('빈 답');
        d.bible = String(res).trim().slice(0, 6000); cfg().useCard = false; saveCfg(); toast('설정집을 만들었어요. 이제 설정집이 있으면 카드 대신 설정집을 봐요');
    } catch (e) { toast(`설정집을 못 만들었어요: ${e?.message ?? e}`); }
    done('bible', job); if (here() === cid) save(); render();
}
function worldText() {
    const c = ctx(), d = data(false), ch = c.characters?.[c.characterId], out = [], n = Number(cfg().chatN) || 0;
    // 🔌 on its own: the card and the story are not read at all; a setting digest the user wrote still counts
    if (cfg().solo) return d?.bible ? `Setting digest: ${d.bible}` : 'A present-day big city. Fling is an ordinary phone dating app there. Nothing about any ongoing story is known or matters here.';
    if (d?.bible) out.push(`Setting digest: ${d.bible}`);
    if (ch && (cfg().useCard || !d?.bible)) { out.push(`Main character card — ${ch.name}: ${cut(ch.description, d?.bible ? 1200 : 3000)}`); if (ch.scenario) out.push(`Scenario: ${cut(ch.scenario, 800)}`); }
    else if (c.groupId) out.push(`Group story with: ${(c.groups?.find((g) => g.id === c.groupId)?.members ?? []).map((a) => c.characters?.find((x) => x.avatar === a)?.name).filter(Boolean).join(', ')}`);
    const last = n > 0 ? (c.chat ?? []).filter((m) => !m.is_system).slice(-n).map((m) => `${m.name}: ${cut(m.mes, 500)}`) : [];
    if (last.length) out.push(`Recent story (latest last):\n${last.join('\n')}`);
    return out.join('\n') || 'No story yet: a present-day city.';
}
const list = (a) => (a?.length ? a.join(', ') : 'nothing chosen');
// the one-line setting Fling remembers was written either for the story's world or for Fling on its own; after switching, the other one no longer applies
const sameMode = (d) => !!d?.worldSolo === !!cfg().solo;
const worldOf = (d) => (d?.world && sameMode(d) ? d.world : null);
const worldOr = (d) => worldOf(d) ?? (cfg().solo ? 'a present-day big city' : 'the world of the current story');
function tasteWords(d) {
    const e = Object.entries(d.taste).filter(([, v]) => v), up = e.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k), down = e.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([k]) => k);
    return { up, down };
}
const aliasNote = (d) => (aliasOn(d) ? `; "${d.me.name.trim()}" is marked by Fling as an alias: a made-up nickname, openly not their real name, and the real name is not shown to anyone. You know only the alias. Take it as you would: a little guarded, a little intriguing, or a reason to trust them slightly less at first` : '');
// what the review scored: the profile as others see it, without the tier itself
// only what I typed or picked counts: translations arriving later, photo recognition and date reviews do not make it "changed"
const profSig = (d) => { const m = d.me ?? {}, t = JSON.stringify([m.bio, m.more, m.tags, m.wish, m.wealth, m.height, m.job, m.info, m.hobbies, (m.qa ?? []).map((x) => [x.q, x.a]), (m.pics ?? []).map((x) => x.img || x.look), m.hide, m.sex]); let h = 7; for (const ch of t) h = (h * 31 + ch.codePointAt(0)) % 1e9; return h; };
const meLine = (d) => (oriOn() ? `${mySex(d) === 'm' ? 'a man' : 'a woman'}; ` : '') + (oriOn() && myPos(d) ? `in bed wants to be ${POS.find((x) => x[0] === myPos(d))[2]}; ` : '') + meBase(d) + (!d.me.hide?.all && !hid(d, 'info') && cats(d).some((k) => k.mine) ? `; also on the profile: ${cats(d).filter((k) => k.mine).map((k) => `${k.nameEn}: ${k.mineEn || k.mine}`).join(', ')}` : '') + aliasNote(d);
const meBase = (d) => (d.me.hide?.all ? `profile set to private: only the name shows, nothing else; they chose not to share anything about themselves yet${d.judge ? `; ${tierEn(d.judge.score, myName())}` : ''}` : meFull(d));
const meFull = (d) => `${hid(d, 'about') ? 'profile line kept private' : d.me.bioEn || d.me.bio || 'no line written'}; traits: ${list(d.me.tags)}${wishOf(d.me.wish) ? `; on Fling for: ${wishOf(d.me.wish)[2]}` : ''}${d.me.wealth && !hid(d, 'info') ? `; means: ${d.me.wealth}` : ''}${d.judge ? `; ${tierEn(d.judge.score, myName())}` : `; ${myName()} has no Fling tier yet (never reviewed)`}${d.me.more && !hid(d, 'about') ? `; about: ${cut(d.me.moreEn || d.me.more, 600)}` : ''}${(d.me.qa ?? []).filter((x) => x.a).length && !hid(d, 'about') ? `; answers on the profile: ${d.me.qa.filter((x) => x.a).map((x) => `${QA.find((q) => q[0] === x.q)?.[2] ?? x.q} — ${cut(x.aEn || x.a, 200)}`).join(' / ')}` : ''}${(() => { const m = d.me, i = hid(d, 'info') ? {} : m.info ?? {}, bits = hid(d, 'info') && hid(d, 'hobby') ? [] : [!hid(d, 'info') && m.height ? `${m.height} cm` : '', ...INFO.map(([k, , o]) => o.find((x) => x[0] === i[k])?.[2] ?? ''), !hid(d, 'info') && m.job ? `works as ${m.jobEn || m.job}` : '', !hid(d, 'hobby') && (m.hobbies ?? []).length ? `into ${m.hobbies.map((k) => HOBBY.find((x) => x[0] === k)?.[2]).filter(Boolean).join(', ')}` : ''].filter(Boolean); return bits.length ? `; listed details: ${bits.join(', ')}` : ''; })()}${ratedMe(d).length ? `; men who met ${myName()} in person rated them ${ratedAvg(d)}/5 on Fling: ${ratedMe(d).slice(0, 3).map((r) => `"${cut(r.t, 100)}"`).join(' ')}` : ''}${(() => { const k = HIDE.slice(1).filter(([x]) => hid(d, x)).map(([x]) => ({ pics: 'photos', about: 'self-introduction', info: 'personal details', hobby: 'hobbies' })[x]); return k.length ? `; keeps private on purpose: ${k.join(', ')}` : ''; })()}${d.me.auto ? '; this profile was filled in automatically by Fling\'s twenty-question personality quiz: it reads a little tidy and template-like, so you are curious who they really are behind it' : ''}${(d.me.pics ?? []).length && !hid(d, 'pics') ? `; main profile photo: ${photoEn(d.me.txtOnly ? '' : d.me.pics[0].seen, d.me.pics[0].lookEn || d.me.pics[0].look) || 'a photo with no caption'}${d.me.pics.length > 1 ? `; photo album on the profile: ${d.me.pics.slice(1).map((x, i) => `(${i + 1}) ${photoEn(d.me.txtOnly ? '' : x.seen, x.lookEn || x.look) || 'a photo with no caption'}`).join(' ')}` : ''}` : ''}`;
// you = his own prompt; he = the story's note about him
const sheetText = (p, he = false) => { const s = p.sheet ?? {}, one = (l, v) => (v ? `\n${l}: ${v}` : ''); return `${one('Appearance', s.appearance)}${one('Personality', s.personality)}${one(he ? 'How he talks' : 'How you text', s.speech)}${one('Background', s.background)}${one('In love', s.dating)}${p.likes ? `\nLikes: ${p.likes}.` : ''}${p.dislikes ? ` Cannot stand: ${p.dislikes}.` : ''}${p.vitals ? `\nListed on ${he ? 'his' : 'your'} profile — ${p.vitals.replace(/\n/g, '; ')}` : ''}${p.grade ? `\nMatchmaking-agency grade (for job, money and family; not the Fling tier): ${p.grade}.` : ''}${p.badges ? ` Verified: ${p.badges.replace(/\n/g, ', ')}.` : ''}${p.ideal ? ` Partner ${he ? 'he says he wants' : 'you say you want'}: ${p.ideal}.` : ''}`; };

// ---------- 🎁 the pack: donated pictures and characters that ship with Fling ----------
// Adding one takes two steps and no code: drop the file into pack/bots or pack/pics, add one line to the list next to it.
//   pack/봇 목록.txt    file.png = address | donor | genre, genre | more.webp, more.webp   (the card itself, then extra photos of him)
//   pack/그림 목록.txt  file.png = what the picture shows | donor | genre, genre | 표정   (표정: file_smile, file_shy, file_angry exist too)
const BASE = new URL('.', import.meta.url).href;
const fileUrl = (f) => (/^(\/|https?:|data:)/.test(String(f)) ? String(f) : `${BASE}pack/${String(f).split('/').map((x) => encodeURIComponent(x).replace(/'/g, '%27')).join('/')}`);
let pack = { pics: [], bots: [], okBots: false, okPics: false };
const botImg = (b) => (b.face || /\.png$/i.test(b.file ?? '') ? fileUrl(b.face || b.file) : '');
function rows(text) {
    return String(text ?? '').split(/\r?\n/).map((ln) => { const k = ln.indexOf('='); if (k < 1 || ln.trim().startsWith('#')) return null; return [ln.slice(0, k).trim(), ...ln.slice(k + 1).split('|').map((x) => x.trim())]; }).filter((r) => r?.[0]);
}
// 지향 칸: 이성애 · 동성애 · 양성애 (or the English words); anything else leaves him to the card
const oriOf = (x) => ({ 이성애: 'straight', 동성애: 'gay', 양성애: 'bi', straight: 'straight', gay: 'gay', bi: 'bi' })[String(x ?? '').trim().toLowerCase()] ?? '';
// one block per man:  [지태헌.json]  then  주소 = … / 사진 = … / 추가 사진 = … / 지향 = … / 포지션 = … / 직업 = … / 소개 = … / 기부자 = … / 장르 = …
function botBlocks(text) {
    const t = String(text ?? ''); if (!/^\s*\[[^\]]+\]\s*$/m.test(t)) return null;
    const out = []; let cur = null;
    const KEY = { 주소: 'link', 링크: 'link', 기부자: 'by', 닉: 'by', 장르: 'g', '추가 사진': 'ph', 추가사진: 'ph', 사진: 'face', '대표 사진': 'face', 대표사진: 'face', 지향: 'ori', 포지션: 'ps', 직업: 'job', 소개: 'bio', '한 줄 소개': 'bio' };
    for (const ln of t.split(/\r?\n/)) {
        const l = ln.trim(); if (!l || l.startsWith('#')) continue;
        const h = /^\[(.+)\]$/.exec(l); if (h) { cur = { file: h[1].trim() }; out.push(cur); continue; }
        const k = l.indexOf('='); if (!cur || k < 1) continue;
        const key = KEY[l.slice(0, k).trim()]; if (key) cur[key] = l.slice(k + 1).trim();
    }
    return out.filter((x) => x.file).map((x) => ({ r: [x.file, x.link ?? '', x.by ?? '', x.g ?? '', x.ph ?? '', x.face ?? '', x.ori ?? '', x.ps ?? ''], job: x.job ?? '', bio: x.bio ?? '' }));
}
async function loadPack() {
    const get = async (n) => { try { const r = await fetch(`${BASE}pack/${encodeURIComponent(n)}`, { cache: 'no-cache' }); return r.ok ? await r.text() : r.status === 404 ? '' : null; } catch (e) { return null; } };
    const genre = (g) => String(g ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const [bots, pics] = await Promise.all([get('봇 목록.txt'), get('그림 목록.txt')]);   // 직업 · 소개 live in 봇 목록.txt
    // a Korean job and profile line for each donated bot: shown on screen only, the AI still reads his card
    const ko = new Map();
    // 봇 목록.txt is written one man per block ([파일이름] then 칸 = 값 lines); the old one-line form still reads
    const blocks = botBlocks(bots); if (blocks) for (const x of blocks) if (x.job || x.bio) ko.set(`bots/${x.r[0]}`, { ...(x.job ? { job: x.job } : {}), ...(x.bio ? { bio: x.bio } : {}) });
    const more = (x) => String(x ?? '').split(',').map((y) => y.trim()).filter(Boolean).map((y) => `bots/${y}`);
    pack = { okBots: bots !== null, okPics: pics !== null, bots: (blocks ? blocks.map((x) => x.r) : rows(bots)).map(([file, link, by, g, ph, face, ori, ps]) => ({ file: `bots/${file}`, link: /^https?:\/\//.test(link ?? '') ? link : '', by: by || '', genre: genre(g), pics: more(ph), ...(ko.has(`bots/${file}`) ? { ko: ko.get(`bots/${file}`) } : {}), ...(face ? { face: face.includes('/') ? face : `bots/${face}` } : {}), ...(oriOf(ori) ? { orient: oriOf(ori) } : {}), ...(posOf(ps) ? { pos: posOf(ps) } : {}) })),
        pics: rows(pics).filter((r) => r[1] || r[5]).map(([file, a, by, g, faces, desc]) => { const kr = /[가-힣]/.test(a ?? ''), ks = kr ? tagKeys(a) : []; return { file: `pics/${file}`, look: kr ? (desc || ks.map((k) => k.replace(/_/g, ' ')).join(', ')) : a, keys: ks, by: by || '', genre: genre(g), faces: !!faces }; }) };
    // a picture a donated bot uses as his face is his alone
    pack.pics = pack.pics.filter((x) => !pack.bots.some((b) => b.face === x.file));
    mergeLib();
}
// a donated character is a real card file: his name and sheet are read straight out of the picture
async function readCard(url) {
    try {
        const b = new Uint8Array(await (await fetch(url)).arrayBuffer()), dv = new DataView(b.buffer), lat = new TextDecoder('latin1'), raw = {};
        if (b[0] !== 0x89) { const j = JSON.parse(new TextDecoder().decode(b)), d = j.data ?? j; return { name: String(d.name ?? '').trim(), notes: String(d.creator_notes ?? d.creatorcomment ?? ''), text: [d.description, d.personality, d.scenario].filter(Boolean).join('\n\n') }; }
        for (let i = 8; i + 12 <= b.length;) { const n = dv.getUint32(i), t = lat.decode(b.subarray(i + 4, i + 8)); if (t === 'tEXt') { const d = b.subarray(i + 8, i + 8 + n), z = d.indexOf(0); raw[lat.decode(d.subarray(0, z))] = lat.decode(d.subarray(z + 1)); } i += 12 + n; }
        const t = raw.ccv3 ?? raw.chara; if (!t) return null;
        const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)))), d = j.data ?? j;
        return { name: String(d.name ?? '').trim(), notes: String(d.creator_notes ?? ''), text: [d.description, d.personality, d.scenario].filter(Boolean).join('\n\n') };
    } catch (e) { return null; }
}
// 📇 what a card itself states, word for word: height, looks, a personality line, likes and dislikes.
// Only lines the card really has; nothing is rewritten here, the screen shows them translated.
function cardFacts(text, name) {
    const KEY = [[/^height$/i, 'height'], [/^(hair|eyes|hair\s*(&|and)\s*eyes|face|facial features|face\s*(&|and)\s*impression|features|build|physique)$/i, 'look'], [/^(surface personality|personality|public persona|personality summary)$/i, 'pers'], [/^(likes|likes\s*(&|and)\s*hobbies|hobbies\s*(&|and)\s*likes)$/i, 'likes'], [/^dislikes$/i, 'dislikes']];
    const keyOf = (x) => KEY.find(([r]) => r.test(x.trim()))?.[1] ?? '';
    // plain facts for the profile's info grid, only when the card has the line
    const VIT = [[/^(residence|lives in|location|home)$/i, '사는 곳'], [/^(nationality)$/i, '국적'], [/^(birthday|date of birth|birth date)$/i, '생일'], [/^(education|school|university)$/i, '학력'], [/^(weight)$/i, '몸무게'], [/^(mbti)$/i, 'MBTI'], [/^(blood type|blood)$/i, '혈액형'], [/^(zodiac|zodiac sign|star sign)$/i, '별자리'], [/^(religion)$/i, '종교'], [/^(smoking|smokes|smoker)$/i, '흡연'], [/^(drinking|drinks|alcohol)$/i, '음주'], [/^(dominant hand|hand)$/i, '주로 쓰는 손']];
    const vit = [];
    const own = (v) => String(v ?? '').replace(/\{\{char\}\}/gi, name).trim();
    const out = { look: [], pers: [], likes: [], dislikes: [] }; let sect = '';
    for (const raw of String(text ?? '').split(/\r?\n/)) {
        const bullet = /^\s*([-·•*]|\d+\.)\s+/.test(raw), l = raw.replace(/[*_#>`]/g, '').replace(/^\s*([-·•]|\d+\.)\s*/, '').trim();
        if (!l) { if (sect && out[sect].length) sect = ''; continue; }
        const m = /^([A-Za-z][A-Za-z &/'-]{1,32})\s*[:：]\s*(.*)$/.exec(l);
        if (m) { const k = keyOf(m[1]); sect = ''; const vl = !k && m[2].trim() && VIT.find(([r]) => r.test(m[1].trim()))?.[1]; if (vl && !vit.some((x) => x[0] === vl) && !/\{\{user\}\}/i.test(m[2])) vit.push([vl, cut(own(m[2]).split(/\s+[—–(]|[.;]\s/)[0].replace(/[,.;]$/, ''), 40)]); if (!k) continue; if (m[2].trim()) { if (k === 'height') out.h ??= m[2]; else out[k].push(k === 'look' && m[2].trim().length < 25 ? `${m[1].trim()}: ${own(m[2])}` : own(m[2])); } else if (k !== 'height') sect = k; continue; }
        const hk = keyOf(l); if (hk && hk !== 'height') { sect = hk; continue; }
        if (sect && (bullet || sect === 'pers') && out[sect].length < 6) { out[sect].push(own(l)); continue; }
        sect = '';
    }
    const clean = (a) => a.filter((x) => x && !/\{\{user\}\}/i.test(x));
    const first = (x) => (/^(.+?[.!?])(\s|$)/.exec(x)?.[1] ?? x);
    const h = Number(/(\d{3})\s*cm/i.exec(out.h ?? '')?.[1] ?? /(?:height|physique|build|키)[^\n\d]{0,24}(\d{3})\s*cm/i.exec(text)?.[1] ?? /\b(\d{3})\s*cm\b/i.exec(text)?.[1]) || '';
    return { vit, height: h >= 140 && h <= 230 ? h : '', appear: cut(clean(out.look).slice(0, 3).map((x) => (/[.!?…]$/.test(x) ? x : `${x}.`)).join(' '), 260), pers: cut(first(clean(out.pers)[0] ?? ''), 160), likes: cut(clean(out.likes).join(', '), 120), dislikes: cut(clean(out.dislikes).join(', '), 120) };
}
// what Fling needs to know about a card: who he is, his age and job if the sheet says
function cardNote(c) {
    const at = c.text.search(/(name|이름)\s*[:：]/i);
    return { ...cardFacts(c.text, c.name), name: c.name, brief: cut(`${c.notes} ${c.text.slice(Math.max(0, at))}`, 700), notes: cut(c.notes, 200), age: Number((/(?:Age|나이)\**\s*[:：]\D{0,12}(\d{2})/i.exec(c.text) ?? /\b(?:Male|Man)\b\D{0,12}(\d{2})\b/.exec(c.text))?.[1]) || '', job: cut((/(?:Occupation|직업)\**\s*[:：]\**\s*([^\n.]+)/i.exec(c.text)?.[1] ?? '').replace(/[*_]/g, '').split(/[,(]/)[0].trim(), 38) };
}
// 🎁 my own shelf: pictures and character cards I add myself, used by every chat just like the pack
const lib = () => { const s = cfg(); s.lib ??= { pics: [], bots: [] }; return s.lib; };
function mergeLib() {
    const l = lib();
    pack.pics = [...pack.pics.filter((x) => !x.lib), ...l.pics.map((x) => ({ file: x.img, look: x.lookEn || x.look || 'a man', by: '', genre: [], lib: true }))];
    pack.bots = [...pack.bots.filter((x) => !x.lib), ...l.bots.map((x) => ({ file: x.img, name: x.name, cardName: x.name, brief: x.brief, notes: x.notes, age: x.age, job: x.job, link: '', by: '', genre: [], lib: true }))];
}
// the free translator, whatever the translation setting: descriptions the user types go to the AI in English
// 🈯 the men may text in a foreign language while the screen stays Korean: names and profiles are then shown in Korean,
// and the AI keeps reading the originals
const foreign = () => !trOn() && !isKo(cfg().lang);
async function toKo(text) {
    if (!String(text ?? '').trim()) return '';
    try { trMod ??= await import('/scripts/extensions/translate/index.js'); return (await trMod.translate(String(text), 'ko', 'google')) || ''; } catch (e) { return ''; }
}
// men made before this, with foreign-language profiles, get their Korean view once
async function koCatchUp() {
    const d = data(false); if (!d || !(foreign() || trOn())) return false;
    const l = [...d.deck, ...Object.values(d.people)].filter((c) => !c.v?.name && !c.koTried && (trOn() || !/[가-힣]/.test(c.name))).slice(0, 12); if (!l.length) return false;
    for (const c of l) c.koTried = true; await showCards(l); save(); return true;
}
const disp = (t) => (trOn() ? tr(t) : foreign() ? toKo(t) : '');
// the name as the screen shows it; the AI always gets p.name
const nm = (p) => p?.v?.name || p?.name || '';
async function toEn(text) {
    if (!String(text ?? '').trim()) return '';
    try { trMod ??= await import('/scripts/extensions/translate/index.js'); return (await trMod.translate(String(text), 'en', 'google')) || ''; } catch (e) { return ''; }
}
// the card's own lines in Korean for the screen, in one translation request; Korean lines stay as they are
async function koFacts(f) {
    const ks = Object.keys(f).filter((k) => String(f[k] ?? '').trim() && !/[가-힣]/.test(f[k])), out = Object.fromEntries(Object.keys(f).filter((k) => /[가-힣]/.test(f[k] ?? '')).map((k) => [k, f[k]]));
    if (!ks.length) return out;
    const got = String(await toKo(ks.map((k) => f[k]).join(CUT)) ?? '').split(/\s*@\s?@\s?@\s*/);
    if (got.length === ks.length && got.every((x) => x.trim())) { ks.forEach((k, i) => { out[k] = got[i].trim(); }); return out; }
    for (const k of ks) { const v = await toKo(f[k]); if (!v) return null; out[k] = v; }
    return out;
}
// each card is opened once per browser to learn who he is; after that the note is remembered
async function packReady() {
    await ready;
    let memo = {}; try { memo = JSON.parse(localStorage.getItem('fate_pack6') ?? '{}'); } catch (e) { /* no storage */ }
    for (const b of pack.bots) {
        if (b.name) continue;
        // the file size tells when a donor's card was replaced under the same name, so it is read again
        const len = await fetch(fileUrl(b.file), { method: 'HEAD', cache: 'no-cache' }).then((r) => (r.ok ? r.headers.get('content-length') : null)).catch(() => null);
        if (memo[b.file] && len && memo[b.file].len && memo[b.file].len !== len) delete memo[b.file];
        if (!memo[b.file]) { const c = await readCard(fileUrl(b.file)); if (!c?.name) continue; memo[b.file] = cardNote(c); }
        if (len) memo[b.file].len = len;
        // no 직업 · 소개 written in 봇 목록.txt: the job and note the card itself has are shown translated, nothing added
        const listKo = b.ko, m = memo[b.file];
        if (!m.ko) m.ko = await koFacts({ job: m.job, bio: m.notes || m.pers, likes: m.likes, dislikes: m.dislikes, appear: m.appear, ...Object.fromEntries((m.vit ?? []).map((x, i) => [`vit${i}`, x[1]])) });
        Object.assign(b, m); b.own = listKo ? { ...listKo } : null; b.cardVit = (m.vit ?? []).map((x, i) => [x[0], m.ko?.[`vit${i}`] || x[1]]); b.ko = Object.fromEntries(Object.entries({ ...(m.ko ?? {}), ...(listKo ?? {}) }).filter(([k]) => !/^vit\d/.test(k))); if (!Object.keys(b.ko).length) delete b.ko; b.cardName = b.name; b.name = b.file.split('/').pop().replace(/\.\w+$/, ''); if (b.cardName && b.cardName !== b.name) b.brief = `(his sheet calls him ${b.cardName}) ${memo[b.file].brief}`;
    }
    pack.bots = pack.bots.filter((b) => b.name);
    try { localStorage.setItem('fate_pack6', JSON.stringify(memo)); } catch (e) { /* no storage */ }
}
// cards saved before the pack changed: pictures follow this install, donated cards follow their file, and what was removed is dropped
let ready = null;
async function mend() {
    const d = data(false); if (!d) return false;
    if (migrateAttr(d)) save();
    await packReady(); if (!pack.okBots && !pack.okPics) return false;
    const bots = new Map(pack.bots.map((b) => [b.file, b])), pics = new Set(pack.pics.map((x) => x.file)), was = JSON.stringify([d.deck, d.people, d.cold]);
    const fix = (c) => {
        if (!c) return true;
        if (c.botFile) { const b = bots.get(c.botFile); if (!b) { if (!pack.okBots || !/^bots\//.test(c.botFile)) return true; delete c.img; return false; } const ed = c.ed ?? []; if (!ed.includes('name')) c.name = b.name; if (!ed.includes('img')) { if (botImg(b)) c.img = botImg(b); else delete c.img; } if (b.orient) c.orient = b.orient; if (b.pos) c.pos = b.pos; else delete c.pos; if (!c.full) { for (const k of ['height', 'likes', 'dislikes', 'appear', 'cardVit']) if (b[k] && !ed.includes(k)) c[k] = b[k]; } if (!c.tasted) { c.on = []; c.off = []; } if (b.ko && !c.full) c.v = { ...(c.v ?? {}), ...Object.fromEntries(Object.entries(b.ko).filter(([k]) => !ed.includes(k) && !(c.quick && (k === 'job' || k === 'bio') && !b.own?.[k]))) };
            if (c.full && b.own) for (const k of ['job', 'bio']) if (b.own[k] && !ed.includes(k)) (c.v ??= {})[k] = b.own[k]; applyQuick(c); if (b.pics?.length) c.pics = b.pics.map(fileUrl); else delete c.pics; return true; }
        const i = String(c.img ?? '').indexOf('/pack/'); if (i < 0) return true;
        let f = ''; try { f = decodeURIComponent(c.img.slice(i + 6)); } catch (e) { /* odd address */ }
        if (pics.has(f)) c.img = fileUrl(f); else if (pack.okPics) delete c.img;
        return true;
    };
    d.deck = (d.deck ?? []).filter(fix); d.passed = (d.passed ?? []).filter(fix); Object.values(d.people ?? {}).forEach(fix); fix(d.cold);
    const changed = (await freshBots(d)) || was !== JSON.stringify([d.deck, d.people, d.cold]); if (changed) save();
    return changed;
}
const some = (arr, n) => arr.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
// 👀 which pictures are offered: the more of a picture's tags match the looks I am drawn to (and what my swipes taught), the likelier it is
function picScore(d, p) {
    const on = d.want?.on ?? [], off = d.want?.off ?? [], t = d.picTaste ?? {}, ks = p.keys ?? [];
    const learned = clamp(ks.reduce((n, k) => n + (t[k] ?? 0), 0) * .4, -1.5, 1.5);
    return Math.max(.1, 1 + 2 * ks.filter((k) => on.includes(k)).length - 2.5 * ks.filter((k) => off.includes(k)).length + learned);
}
function picPool(d, list, n) {
    const off = d.want?.off ?? [], ok = list.filter((p) => !(p.keys ?? []).some((k) => off.includes(k))), pool = ok.length >= n ? ok : list;
    const lean = pool.map((p) => [Math.random() ** (1 / picScore(d, p)), p]).sort((a, b) => b[0] - a[0]).slice(0, Math.ceil(n * 2 / 3)).map((x) => x[1]);
    return [...lean, ...some(pool.filter((p) => !lean.includes(p)), n - lean.length)];
}
// the 👀 looks his picture carries (donated pictures only)
const looksOf = (c) => { const f = packFile(c?.img); return (f && pack.pics.find((x) => x.file === f)?.keys) || []; };
// 💞 my taste (the looks and traits I picked in 골라 보기): men who fit it stand higher in the gems and the ranking I see
const tasteOf = (c, d) => { const w = d?.want ?? {}, t = [c?.type, ...(c?.tags ?? []), ...looksOf(c)].filter(Boolean); return clamp(t.filter((k) => w.on?.includes(k)).length - t.filter((k) => w.off?.includes(k)).length, -2, 2); };
const lookFit = (c, d) => { const ks = looksOf(c); return ks.filter((k) => d.want?.on?.includes(k)).length - ks.filter((k) => d.want?.off?.includes(k)).length; };
// a swipe teaches which looks I go for: the tags of his picture count up on ♥ and down on ✕
function learnLook(d, c, yes) {
    const f = packFile(c?.img); const p = f && pack.pics.find((x) => x.file === f); if (!p?.keys?.length) return;
    d.picTaste ??= {}; d.taste ??= {}; for (const k of p.keys) { d.picTaste[k] = clamp((d.picTaste[k] ?? 0) + (yes ? .5 : -.35), -3, 3); d.taste[k] = (d.taste[k] ?? 0) + (yes ? 1 : -1); }
}
// ↩ a pass taken back: what that picture taught about my taste in looks goes back as well
function unLook(d, c) {
    const f = packFile(c?.img); const p = f && pack.pics.find((x) => x.file === f); if (!p?.keys?.length || !d.picTaste) return;
    for (const k of p.keys) { d.picTaste[k] = clamp((d.picTaste[k] ?? 0) + .35, -3, 3); d.taste[k] = (d.taste[k] ?? 0) + 1; }
}
function packText(d, taken) {
    const used = new Set(d.usedPics ?? []), names = new Set(taken);
    const pics = picPool(d, pack.pics.map((p, i) => ({ ...p, i })).filter((p) => !used.has(p.file) && okPic(p)), 12), bots = some(pack.bots.map((b, i) => ({ ...b, i })).filter((b) => !b.lib && !names.has(b.name) && okBot(b)), 8);
    const tags = (x) => `${x.tags?.length ? `; ${x.tags.join(', ')}` : ''}${x.genre?.length ? `; genre: ${x.genre.join('/')}` : ''}`;
    return `${pics.length ? `\nPortrait pool — finished pictures for the cards. Use them: every card takes a picture while any are left. Give each card "pic": the number of the closest picture, never the same number twice. A loose match is enough (hair, mood or style), and the genre tag is a hint, not a rule; write the man so that he fits the picture you gave him. "pic":null only when the list is empty. A fixed name or job comes with the picture: keep it.\n${pics.map((p) => `${p.i}: ${p.look ?? 'a man'}${tags(p)}${p.name ? `; fixed name: ${p.name}` : ''}${p.job ? `; fixed job: ${p.job}` : ''}`).join('\n')}` : ''}${bots.length ? `\nGuest pool — finished characters donated to Fling. If one belongs to the genre of this world, or can live in it without breaking who he is, make one of the cards him: keep his name, looks and nature, write his card from the note, and mark "bot": his number. At most one per batch; leave out those who do not fit.\n${bots.map((b) => `${b.i}: ${b.name} — ${cut(b.brief || b.desc, 500)}${tags(b)}`).join('\n')}` : ''}`;
}
const packFile = (img) => { const i = String(img ?? '').indexOf('/pack/'); if (i < 0) return /^\/user\/images\//.test(String(img ?? '')) ? String(img) : ''; try { return decodeURIComponent(img.slice(i + 6)); } catch (e) { return ''; } };
function recycle(d) {
    const used = new Set(d.usedPics ?? []); if (pack.pics.filter((x) => !used.has(x.file) && okPic(x)).length >= 5) return;
    const held = new Set([...Object.values(d.people), ...d.deck, ...(d.passed ?? [])].map((x) => packFile(x.img)).filter(Boolean));
    d.usedPics = (d.usedPics ?? []).filter((f) => held.has(f));
}
// 🙈 now and then a new man keeps his face off Fling: his photo is locked, and his tier is low for it
const DULL_RATE = .07, NOPIC_RATE = .35;   // locked photo per card; a faceless picture: at most one card per search
function dull(c, d) {
    if (c.mine || c.botFile || c.rank || c.kept || Math.random() >= DULL_RATE) return c;
    const f = String(c.img ?? '').indexOf('/pack/') >= 0 ? (() => { try { return decodeURIComponent(c.img.slice(c.img.indexOf('/pack/') + 6)); } catch (e) { return ''; } })() : '';
    if (f) d.usedPics = (d.usedPics ?? []).filter((x) => x !== f);   // the portrait he would have had goes back to the pool
    delete c.img; delete c.faces; delete c.by; delete c.pics;
    c.rating = Math.round((1.5 + Math.random() * 1.3) * 10) / 10; c.hidePic = true;
    c.core = `${c.core ?? ''} He keeps his profile photo locked and hidden; people judge him for it, and he shows it only to someone he likes.`.trim();
    return c;
}
// 📷 a man whose profile picture is not his face: shown as words until (and unless) AutoPic draws it
function noFace(c, d, x, draw) {
    if (c.botFile || c.mine) return c;
    const f = String(c.img ?? '').indexOf('/pack/') >= 0 ? (() => { try { return decodeURIComponent(c.img.slice(c.img.indexOf('/pack/') + 6)); } catch (e) { return ''; } })() : '';
    if (f) d.usedPics = (d.usedPics ?? []).filter((y) => y !== f);
    delete c.img; delete c.faces; delete c.by; delete c.pics;
    c.stock = line1(x.nopic).slice(0, 60); c.picSeen = `not a photo of his face: ${c.stock}`;
    c.rating = clamp(Number(c.rating) || 2.4, 1.5, 3); c.core = `${c.core ?? ''} His profile picture does not show his face: ${c.stock}.`.trim();
    const art = draw ? artOf(x.art) : null; if (art) { c.art = art; c.aid = Math.random().toString(36).slice(2, 10); later0(() => apGo(c)); }
    return c;
}
function dress(c, d) {
    const b = Number.isInteger(c.bot) && okBot(pack.bots[c.bot]) ? pack.bots[c.bot] : null, free = () => { const l = pack.pics.filter((x) => okPic(x) && !(d.usedPics ?? []).includes(x.file)), ok = l.filter((x) => !(x.keys ?? []).some((k) => (d.want?.off ?? []).includes(k))); return some(ok.length ? ok : l, 1)[0] ?? null; };
    const offPic = (x) => (x?.keys ?? []).some((k) => (d.want?.off ?? []).includes(k));   // the AI may name a picture it was not offered: one with a look I am put off by is refused
    let p = b?.file || b?.pic ? { file: b.face || b.file || b.pic, by: b.by, own: true } : Number.isInteger(c.pic) && okPic(pack.pics[c.pic]) && !offPic(pack.pics[c.pic]) ? pack.pics[c.pic] : null;
    if (!b && (!p?.file || (d.usedPics ?? []).includes(p.file))) p = free();   // no pick, or one already taken: any picture still unused
    if (b) { c.name = b.name; if (b.orient) c.orient = b.orient; if (b.pos) c.pos = b.pos; if (b.file) c.botFile = b.file; if (b.pics?.length) c.pics = b.pics.map(fileUrl); if (b.by) c.by = b.by; if (/^https?:\/\//.test(b.link ?? '')) c.link = b.link; }
    if (p?.file && (p.own || !(d.usedPics ?? []).includes(p.file))) { c.img = fileUrl(p.file); if (p.by) c.by = p.by; if (p.name) c.name = p.name; if (p.faces) c.faces = true; if (!p.own) (d.usedPics ??= []).push(p.file); }
    delete c.pic; delete c.bot; return c;
}

// ---------- ⏳ matches fade: one I never wrote to is gone after a day (or 20 story turns); a 🌙 tonight-only room after 8 hours (or 10) ----------
const wrote = (p) => p.msgs.some((m) => m.me && m.kind !== 'skip');
const fadeLeft = (p, d) => (p.since == null || wrote(p) ? null : DAY - (now(d) - p.since));
function fade(d) {
    const t = now(d), n = turnNo(), out = [], warn = [];
    for (const p of Object.values(d.people)) {
        if (d.royal === p.id || p.status === 'story' || p.status === 'gone') continue;
        if (p.night && (t - p.night.at >= 8 * HOUR || n - p.night.turn >= 10)) out.push([p, `🌙 밤이 지나 ${nm(p)}님과의 대화방이 사라졌어요`]);
        else if (!wrote(p) && p.since != null && (t - p.since >= DAY || n - (p.sinceTurn ?? n) >= 20)) out.push([p, `⏳ 말을 걸지 않아 ${nm(p)}님과의 매칭이 사라졌어요`]);
        // ⏳ the last few hours (or story turns): one heads-up, the way apps warn before a match expires
        else if (!wrote(p) && p.since != null && !p.fadeTold && (t - p.since >= DAY - 3 * HOUR || n - (p.sinceTurn ?? n) >= 15)) { p.fadeTold = true; warn.push(p); }
    }
    for (const [p, msg] of out) { delete d.people[p.id]; if (ui.who === p.id) ui.who = ''; toast(msg); }
    for (const p of warn) if (!(ui.open && ui.view === 'talk' && ui.who === p.id)) toast(`⏳ 곧 ${nm(p)}님과의 매칭이 사라져요 · 눌러서 말 걸기`, () => goRoom(p.id));
    if (out.length) { save(); setStory(); } else if (warn.length) save();
}
// 👀 someone who has not been swiped yet looks at my profile; the app says so, as dating apps do. Higher tiers get looked at more
const VIEW_PULL = { stone: 0, bronze: .03, silver: .06, gold: .1, dia: .16 };
function visitor(d, chance) {
    if (!d || d.royal || Math.random() >= chance * (1 + VIEW_PULL[myTier(d)] * 4)) return;
    const pool = d.deck.filter((c, i) => i && !c.viewed && !c.mine && !c.kept && intoMe(c, d)); if (!pool.length) return;
    const c = pool[Math.floor(Math.random() * pool.length)]; c.viewed = now(d); d.views = (d.views ?? 0) + 1; save();
    toast(`👀 ${nm(c)}님이 내 프로필을 봤어요`);
}
// 💗 the men who liked me: shown on their card already, or hidden until I pay to see them
const likers = (d) => [...d.deck, ...(d.passed ?? [])].filter((c, i, all) => c.liked && !c.mine && !c.kept && !d.people[c.id] && all.findIndex((x) => x.id === c.id) === i);
function likeBack(d, id) {
    const c = likers(d).find((x) => x.id === id); if (!c) return; if (d.royal) return toast('로얄매칭 중이라 새로 이어질 수 없어요'); if (blockedBy(d, c)) return toast('🚫 나를 차단한 사람이에요');
    d.deck = d.deck.filter((x) => x.id !== id); d.passed = (d.passed ?? []).filter((x) => x.id !== id);
    matchWith(c, d); ui.view = 'meet'; save();
}
// 🎯 the more he likes me, and the better my profile does on Fling, the fewer others he keeps texting
const focusOf = (p, d) => clamp((p.like - 20) / 60 + (d.judge ? (d.judge.score - 3) * .12 : 0) + (ratedMe(d).length ? (ratedAvg(d) - 3) * .06 : 0), 0, 1);
const others = (p, d) => (d.royal === p.id ? 0 : Math.round((p.talking ?? 0) * (1 - focusOf(p, d))));
const onlyMe = (p, d) => d.royal === p.id || ((p.talking ?? 0) > 0 && others(p, d) === 0);
// 🧹 what can be emptied in this chat, one part at a time
const WIPE = [['meet', '만나기', '만나기 카드와 스와이프 취향을'], ['talk', '대화', '이어진 사람과 대화를 모두'], ['surf', '서핑', '서핑 대화를'], ['board', '게시판', '게시판 글과 쪽지를'], ['me', '내 프로필', '내 프로필과 이끌림을'], ['all', '전부', '플링 사람·대화·루비·취향을 모두']];
// 💾 any card kept for every chat, like my own saved profiles: the card itself, without what happened in this chat
const KEEP = ['name', 'age', 'job', 'height', 'wealth', 'km', 'bio', 'tags', 'type', 'on', 'off', 'look', 'core', 'grade', 'rating', 'badges', 'vitals', 'prompts', 'ideal', 'likes', 'dislikes', 'appear', 'cardVit', 'tasted', 'quick', 'pos', 'sheet', 'wants', 'wish', 'opener', 'orient', 'hobbies', 'poll', 'friend', 'desires', 'info', 'talking', 'exes', 'img', 'pics', 'by', 'link', 'botFile', 'faces', 'v', 'full', 'private', 'ref', 'ed'];
const sameCard = (a, b) => a.name === b.name && (a.botFile ?? '') === (b.botFile ?? '');
function keepCard(id) {
    const d = data(), c = d?.people?.[id] ?? [...(d?.deck ?? []), ...(d?.passed ?? [])].find((x) => x.id === id); if (!c) return;
    const s = cfg(), card = JSON.parse(JSON.stringify(Object.fromEntries(KEEP.filter((k) => c[k] != null).map((k) => [k, c[k]]))));
    s.cardSaved = [{ ...card, at: Date.now() }, ...(s.cardSaved ?? []).filter((x) => !sameCard(x, card))].slice(0, 40); saveCfg(); toast(`💾 ${nm(c)}님 카드를 저장했어요`);
}
// 💗 men I liked are kept for other chats of the same world: a later search there may bring one back, with no call and a new picture
const POOL_MAX = 60, POOL_DEAL = 1;
const worldKey = () => { if (cfg().solo) return 'solo'; const c = ctx(), ch = c.characters?.[c.characterId]; return `ch:${ch?.avatar || ch?.name || c.name2 || ''}`; };
function poolKeep(c) {
    if (!c || c.botFile || c.mine || c.kept || c.pooled || c.hidePic) return;
    const card = JSON.parse(JSON.stringify(Object.fromEntries(KEEP.filter((k) => c[k] != null && !['img', 'pics', 'by', 'faces', 'link', 'ref', 'ed'].includes(k)).map((k) => [k, c[k]])))), s = cfg();
    s.pool = [{ ...card, wk: worldKey(), from: here() ? ctx().chatId : '', at: Date.now() }, ...(s.pool ?? []).filter((x) => !(x.name === card.name && x.wk === worldKey()))].slice(0, POOL_MAX); saveCfg();
}
function poolDeal(d, taken) {
    const wk = worldKey(), cid = ctx().chatId, names = new Set([...taken, ...Object.values(d.people ?? {}).map((p) => p.name), ...(d.deck ?? []).map((x) => x.name), ...(d.passed ?? []).map((x) => x.name)]);
    const l = (cfg().pool ?? []).filter((x) => x.wk === wk && x.from !== cid && !names.has(x.name) && !blockedBy(d, x) && !(d.want?.off ?? []).includes(x.type));
    return some(l, POOL_DEAL).map((x) => { const c = JSON.parse(JSON.stringify(x)); for (const k of ['wk', 'from', 'at']) delete c[k]; Object.assign(c, { id: `${Date.now().toString(36)}p${Math.floor(Math.random() * 999)}`, tags: c.tags ?? [], on: c.on ?? [], off: c.off ?? [], cx: {}, pooled: true }); delete c.liked; delete c.shown; return likeRoll(dress(c, d), d); });
}
// 🚫 a card blocked by me: out of the deck, never back in this chat; a man I was talking to is closed too
function cardBlock(id) {
    const d = data(); if (!d) return; const p = d.people?.[id], c = p ?? [...(d.deck ?? []), ...(d.passed ?? [])].find((x) => x.id === id); if (!c) return;
    d.blocks = [...(d.blocks ?? []).filter((x) => x.id !== c.id), { id: c.id, name: c.name, ...(c.botFile ? { botFile: c.botFile } : {}), me: true }];
    d.deck = (d.deck ?? []).filter((x) => x.id !== c.id && x.name !== c.name); d.passed = (d.passed ?? []).filter((x) => x.name !== c.name); d.pins = (d.pins ?? []).filter((x) => x.id !== c.id);
    if (p && p.status !== 'gone') { p.was = p.status; p.status = 'gone'; p.blocked = true; p.iBlocked = true; p.msgs.push({ sys: true, t: '내가 차단했어요' }); if (d.royal === p.id) d.royal = ''; if (ui.who === p.id) { ui.who = ''; ui.view = 'talk'; } }
    save(); setStory(); toast(`🚫 ${nm(c)}님을 차단했어요`);
}
function loadCard(i) {
    const d = data(), x = cfg().cardSaved?.[i]; if (!d || !x) return;
    if ([...Object.values(d.people), ...d.deck].some((c) => sameCard(c, x))) return toast('이 챗에 이미 있는 사람이에요');
    const c = JSON.parse(JSON.stringify(x)); delete c.at;
    Object.assign(c, { id: `${Date.now().toString(36)}k${Math.floor(Math.random() * 999)}`, tags: c.tags ?? [], on: c.on ?? [], off: c.off ?? [], cx: {}, kept: true, liked: true, shown: true });
    const f = packFile(c.img); if (f && !(d.usedPics ?? []).includes(f)) (d.usedPics ??= []).push(f);
    d.passed = (d.passed ?? []).filter((y) => !sameCard(y, c)); d.deck.unshift(c); d.cold = null;
    ui.view = 'meet'; ui.edit = ''; ui.match = ''; ui.more = false; ui.dealt = true; save(); toast(`${nm(c)}님이 만나기에 떴어요`);
}
// 🚫 pictures and donated characters I never want to see again: kept for every chat, undone from the settings
const bans = () => { const s = cfg(); s.ban ??= { pics: [], bots: [] }; return s.ban; };
const okPic = (x) => !!x && !bans().pics.includes(x.file), okBot = (b) => !!b && !bans().bots.includes(b.file);
// every copy of one card in this chat: the man I am texting, and his card in the deck or among the passed
const cardsOf = (d, id) => [d?.people?.[id], ...(d?.deck ?? []).filter((c) => c.id === id), ...(d?.passed ?? []).filter((c) => c.id === id), d?.cold?.id === id ? d.cold : null, d?.undo?.id === id ? d.undo : null].filter(Boolean);
// what I changed by hand stays mine: the pack no longer puts its own name or picture back
const mark = (c, ...ks) => { c.ed = [...new Set([...(c.ed ?? []), ...ks])]; };
const banPicOf = (c) => { const f = packFile(c?.img); return f && pack.pics.some((x) => x.file === f) ? f : ''; };
const banBotOf = (c) => (/^bots\//.test(c?.botFile ?? '') ? c.botFile : '');
function banPic(id) {
    const d = data(), cs = cardsOf(d, id), f = banPicOf(cs[0]); if (!f) return;
    if (!bans().pics.includes(f)) bans().pics.push(f); saveCfg();
    // he gets another picture that is still free, or the anonymous one
    const nx = some(pack.pics.filter((x) => okPic(x) && !(d.usedPics ?? []).includes(x.file)), 1)[0];
    for (const c of cs) { if (nx) { c.img = fileUrl(nx.file); if (nx.faces) c.faces = true; else delete c.faces; if (nx.by) c.by = nx.by; else delete c.by; } else { delete c.img; delete c.faces; delete c.by; } }
    if (nx) (d.usedPics ??= []).push(nx.file);
    save(); toast('🚫 이 그림은 이제 안 떠요');
}
function banBot(id) {
    const d = data(), f = banBotOf(cardsOf(d, id)[0]); if (!f) return;
    if (!bans().bots.includes(f)) bans().bots.push(f); saveCfg();
    d.deck = d.deck.filter((c) => c.botFile !== f); d.passed = (d.passed ?? []).filter((c) => c.botFile !== f); if (d.cold?.botFile === f) d.cold = null; if (d.undo?.botFile === f) d.undo = null;
    if (!d.people[id]) ui.cedit = '';
    save(); toast('🚫 이 사람은 이제 안 떠요');
}
// ✏️ the card as I want it: name, age, job, profile line, who he is. With a translated screen the AI keeps reading English.
async function cardSave(f) {
    const d = data(), id = ui.cedit, cs = cardsOf(d, id); if (!cs.length || busy('cedit')) return;
    const val = (k, n) => String(f.elements[k]?.value ?? '').trim().slice(0, n), name = val('name', 24), age = Number(val('age', 3)) || '', job = val('job', 40), bio = val('bio', 300), core = val('core', 500);
    const job0 = begin('cedit'), cid = here(), two = trOn() || foreign(), ko = (x) => /[가-힣]/.test(x); render();
    const [jobEn, bioEn, coreEn] = await Promise.all([two && ko(job) ? toEn(job) : '', two && ko(bio) ? toEn(bio) : '', ko(core) ? toEn(core) : '']);
    done('cedit', job0); if (here() !== cid) return;
    for (const c of cs) {
        if (name && name !== nm(c)) { c.name = name; if (c.v) delete c.v.name; mark(c, 'name'); }
        if (age !== (c.age || '')) c.age = age;
        for (const [k, v, en] of [['job', job, jobEn], ['bio', bio, bioEn]]) if (v !== shc(c, k)) { if (two && en) { c[k] = en; (c.v ??= {})[k] = v; } else { c[k] = v; if (c.v) delete c.v[k]; } mark(c, k); }
        if (core && core !== c.core) { c.core = (coreEn || core).slice(0, 500); mark(c, 'core'); }
    }
    ui.cedit = ''; save(); setStory(); toast('✏️ 카드를 고쳤어요'); render();
}
function cardPic(id, url) {
    const d = data(); if (!d) return;
    for (const c of cardsOf(d, id)) { if (url) c.img = url; else delete c.img; delete c.faces; mark(c, 'img'); }
    save(); render();
    // what the new photo shows becomes his looks, so his texts and selfies match the picture
    if (url) { const cid = here(); see(url).then((v) => { if (!v || here() !== cid) return; for (const c of cardsOf(d, id)) if (c.img === url) { c.sheet = { ...(c.sheet ?? {}), appearance: cut(v, 600) }; c.picSeen = cut(v, 600); } save(); }); }
}
function cardEditView(c, d) {
    const pf = banPicOf(c), bf = banBotOf(c);
    return { head: '<button class="ft-back" data-act="cedit-x" aria-label="뒤로">‹</button><b class="ft-name">✏️ 카드 수정</b>',
        body: `<div class="ft-cedit"><span class="ft-big sm">${pic(c, true)}</span><div><label class="ft-pic"><span>${busy('cpic') ? '올리는 중…' : '🖼 사진 바꾸기'}</span><input type="file" accept="image/*" data-cpic hidden></label>${c.img ? '<button class="ft-quiet" data-act="cpic-x">사진 빼기</button>' : ''}</div></div>
<form class="ft-form" data-act="cedit-save"><label class="ft-field"><span>이름</span><input name="name" value="${esc(nm(c))}" autocomplete="off"></label><label class="ft-field"><span>나이</span><input name="age" type="number" min="20" max="99" value="${esc(c.age || '')}"></label><label class="ft-field"><span>하는 일</span><input name="job" value="${esc(shc(c, 'job'))}" autocomplete="off"></label><label class="ft-field col"><span>한 줄 소개</span><input name="bio" value="${esc(shc(c, 'bio'))}" autocomplete="off"></label><label class="ft-field col"><span data-tip="AI가 이 사람을 연기할 때 읽는 글이에요. 한국어로 적어도 영어로 바뀌어 들어가요">성격 · 말투</span><textarea name="core" rows="4">${esc(c.core ?? '')}</textarea></label><button class="ft-cta">${busy('cedit') ? '저장하는 중…' : '저장'}</button></form>
<p class="ft-label">🚫 차단</p><span class="ft-tags"><button class="ft-chip" data-act="card-block" data-k="${esc(c.id)}">이 사람 차단</button></span><p class="ft-sys left">이 챗에서 다시 안 떠요. 대화 중이면 대화방도 닫혀요</p>
${pf || bf ? `<p class="ft-label">🚫 다시 안 뜨게</p><span class="ft-tags">${pf ? '<button class="ft-chip" data-act="ban-pic">이 그림 다시 안 뜨게</button>' : ''}${bf ? '<button class="ft-chip" data-act="ban-bot">이 사람 다시 안 뜨게</button>' : ''}</span><p class="ft-sys left">모든 챗에 적용돼요. 설정 맨 아래에서 풀 수 있어요</p>` : ''}` };
}
// a day's worth of free searches; more cost a few rubies
const dayOf = (d) => [now(d), Date.now()].map((t) => { const x = new Date(t); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; }).join('|');
function findsLeft(d) { if (d.finds?.day !== dayOf(d)) d.finds = { day: dayOf(d), n: 0 }; return Math.max(0, FREE_FINDS + (evOn('find', d) ? 3 : 0) - d.finds.n); }

// ---------- ➕ extra profile fields, made up per story world (shoe size, mana type, anything) ----------
const cats = (d) => d?.cats ?? [];
const catLine = (p, d) => cats(d).map((k) => [k.nameEn || k.name, p.cx?.[k.id]]).filter(([, v]) => v).map(([n, v]) => `${n}: ${v}`).join('; ');
const catJson = (d) => (cats(d).length ? `,"extra":[${cats(d).length} short values in ${outLang()}, in this order: ${cats(d).map((k) => `"${k.nameEn || k.name}"`).join(', ')} — what his profile lists for each, fitting him and this world]` : '');
const catOf = (x, d) => Object.fromEntries(cats(d).map((k, i) => [k.id, line1(Array.isArray(x?.extra) ? x.extra[i] : '').slice(0, 60)]).filter(([, v]) => v));
// one call fills a new field for everyone already on Fling
async function catAdd(name, mine) {
    const d = data(); name = String(name ?? '').trim().slice(0, 30); mine = String(mine ?? '').trim().slice(0, 60); if (!d || !name || busy('cat')) return;
    if (cats(d).some((k) => k.name === name)) return toast('이미 있는 항목이에요');
    const job = begin('cat'), cid = here(); render();
    try {
        const [nameEn, mineEn] = await Promise.all([toEn(name), mine ? toEn(mine) : '']);
        const k = { id: `x${Date.now().toString(36)}`, name, nameEn: nameEn || name, mine, mineEn: mineEn || mine };
        const all = [...Object.values(d.people).filter((p) => p.status !== 'gone'), ...d.deck, ...(d.passed ?? [])].filter((p, i, a) => a.findIndex((y) => y.id === p.id) === i).slice(0, 40);
        const o = all.length ? jsonOf(await ask('You fill in one profile field for people on a dating app inside a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

Fling profiles in this world now show one more field: "${k.nameEn}". ${myName()} filled in their own: ${k.mineEn || 'left blank'}.
Give each man below his value for it: short (a few words or a number with its unit), believable for his looks, nature, job and this world, and varied from man to man. Write the values in ${outLang()}.
${all.map((p) => `${p.id}: ${p.name}${p.age ? `, ${p.age}` : ''}${p.job ? `, ${p.job}` : ''}. ${cut(p.core, 220)}`).join('\n')}
JSON: {"values":{"id":"value"}}`)) : {};
        still(cid);
        (d.cats ??= []).push(k);
        for (const p of all) { const v = line1(o?.values?.[p.id]).slice(0, 60); if (v) for (const x of [d.people[p.id], d.deck.find((y) => y.id === p.id), (d.passed ?? []).find((y) => y.id === p.id)]) if (x) (x.cx ??= {})[k.id] = v; }
        toast(`➕ ${name} 항목이 생겼어요`);
    } catch (e) { toast(`못 만들었어요: ${e?.message ?? e}`); }
    done('cat', job); if (here() !== cid) return; save(); setStory(); render();
}

// ---------- 💘 finding people ----------
const cardJson = (u) => `{"name":"","age":0,"pic":null,"job":"","height":cm,"wealth":"${keys(WEALTH).join('|')}","km":distance from ${u} as a number,"bio":"the line he wrote on his profile: short and offhand, the way real profiles read","tags":[3 of: ${keys(TRAITS).join(', ')}],"type":"one of: ${keys(TYPES).join(', ')}","on":[2 or 3 he is drawn to, from the tags list],"hobbies":[three or four interests he lists, only from: ${keys(HOBBY).join(', ')} — leave out what does not exist in this world; [] if none fits],"off":[1 or 2 that put him off, from the tags list],"grade":"S|A+|A|B+|B|C (the grade a matchmaking agency of this world would give him for job, money and family)","rating":member looks rating 1.0-5.0,"badges":[none to three things Fling verified from documents, two or three words each: identity, job, income, assets, education, family...],"core":"two English sentences: who he really is; then his texting habits in concrete terms (speech level, bubble length, punctuation, how he laughs, emoji or none, a pet phrase) — habits, not adjectives like warm or charming","wish":"what he is on Fling for, one of: ${WISH.map((w) => `${w[0]} (${w[2]})`).join(', ')}","wants":"what he is really on Fling for, a few English words (something serious, a fling, attention, money, company tonight...)","opener":"the first message he would send: one short line about one specific thing on their profile, or a small odd question — no 'I saw your profile', no apology for writing, no self-introduction or pitch, no stock compliment or pickup line, no invitation yet"${oriOn() ? `,"orient":"${keys(ORIENT).join('|')} — whom he is into; open for most men, now and then one is plainly straight or plainly gay; for a person described below, open unless that description says outright whom he is attracted to (past partners alone do not count)","pos":"top|bottom|switch|null — who he is in bed; null for most men, now and then one says it plainly; for a person described below, null unless that description says it outright"` : ''}${crossOn() ? `,"crossed":null or "for at most two cards: where and how often ${u} has passed him lately without talking, at places from the recent story, a few words in ${outLang()}"` : ''}${catJson(data())}}`;
// the rest of his profile, written only once the two of you are really talking
const detailJson = `{"desires":[three to five he keeps private, the ones that truly fit his nature, from: ${keys(DESIRES).join(', ')}],"vitals":[{"label":"","value":""}] (ten to fourteen: exactly the fields a real matchmaking service of this world lists — in a present-day setting height, build, birthday and star sign, job and workplace, education, income bracket, assets, home area and who he lives with, hometown, family, siblings and what the parents do, religion, MBTI, drinking, smoking, pets, days off, marriage plans, children plans, what relationship he wants; in other settings their equivalents such as title, house, lands, rank),"prompts":[{"q":"a profile prompt like the ones dating apps offer","a":"his answer, in his own voice"}] (three, each a different kind: one funny or odd, one about the people, places or moments that made him who he is, one about dating him; every answer is specific to his life, never one word, never a line any man could have written, and leaves something a stranger could ask about),"poll":{"q":"a question he puts to whoever visits his profile, the way dating apps let you post a poll","options":["three short answers to pick from, each telling him something about the person who picks it"]},"friend":{"who":"who wrote it: a friend, sibling, coworker, ex-roommate...","text":"one line that person wrote about him for his profile, in their own voice: fond, teasing, and more honest than he would be"},"ideal":"the partner conditions he lists publicly, one line","likes":"three things he likes","dislikes":"two things he cannot stand","sheet":{"appearance":"English, two sentences: build, face, hair, how he dresses and carries himself","personality":"English, two or three sentences: temperament, habits, contradictions, what sets him off","speech":"English: how he texts, as concrete habits — speech level, bubble length, punctuation, how he laughs, slang, emoji or none, pet phrases, how it changes when he is interested or annoyed","background":"English, two sentences: work, money, where and how he lives, family or past that shaped him","dating":"English, two sentences: how he acts when he wants someone, when jealous, and what ends things for him"},"private":[none to two of: "vitals","prompts","likes","ideal" — parts of his profile he chose to keep off it; most men keep none or one],"secret":{"info":"two or three private details he shows only to paying viewers: his real ideal type, a habit, something he plays down","talking":how many others he is texting on Fling right now (0-6),"exes":"one line on what his past partners were like"}}`;
const line1 = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
let idN = 0;
function norm(x, i) {
    const ok = (v, pool) => (Array.isArray(v) ? v : []).map((y) => String(y).toLowerCase().trim()).filter((y) => pool.includes(y)), low = (v) => String(v ?? '').toLowerCase().trim();
    return { id: `${Date.now().toString(36)}${(idN = (idN + 1) % 1296).toString(36)}${Math.floor(Math.random() * 99)}`, name: String(x.name).slice(0, 24), age: Number(x.age) || '', job: String(x.job ?? '').slice(0, 40), height: Number(x.height) || '', wealth: keys(WEALTH).includes(low(x.wealth)) ? low(x.wealth) : '',
        km: Number.isFinite(Number(x.km)) ? Number(x.km) : null, bio: String(x.bio ?? '').slice(0, 300), tags: ok(x.tags, keys(TRAITS)).slice(0, 4), type: keys(TYPES).includes(low(x.type)) ? low(x.type) : '',
        on: ok(x.on, keys(TRAITS)).slice(0, 3), hobbies: ok(x.hobbies, keys(HOBBY)).slice(0, 4), off: ok(x.off, keys(TRAITS)).slice(0, 2), look: x.look && typeof x.look === 'object' ? x.look : {}, core: String(x.core ?? '').slice(0, 500), grade: ['S', 'A+', 'A', 'B+', 'B', 'C'].includes(String(x.grade ?? '').toUpperCase().trim()) ? String(x.grade).toUpperCase().trim() : '', rating: Number(x.rating) ? clamp(Math.round(Number(x.rating) * 10) / 10, 1, 5) : '',
        badges: (Array.isArray(x.badges) ? x.badges : []).map((b) => line1(b).slice(0, 24)).filter(Boolean).slice(0, 3).join('\n'),
        vitals: (Array.isArray(x.vitals) ? x.vitals : []).filter((v) => v?.label && v?.value).slice(0, 16).map((v) => `${line1(v.label).replace(/:/g, '').slice(0, 24)}: ${line1(v.value).slice(0, 80)}`).join('\n'),
        prompts: (Array.isArray(x.prompts) ? x.prompts : []).filter((v) => v?.q && v?.a).slice(0, 3).map((v) => `${line1(v.q).slice(0, 80)}\n${line1(v.a).slice(0, 200)}`).join('\n'), ideal: line1(x.ideal).slice(0, 160),
        poll: x.poll?.q && Array.isArray(x.poll.options) && x.poll.options.filter(Boolean).length >= 2 ? [x.poll.q, ...x.poll.options.filter(Boolean).slice(0, 3)].map((v) => line1(v).slice(0, 100)).join('\n') : '', friend: x.friend?.text ? `${line1(x.friend.who).slice(0, 30)}\n${line1(x.friend.text).slice(0, 200)}` : '',
        likes: String(x.likes ?? '').slice(0, 120), dislikes: String(x.dislikes ?? '').slice(0, 120), sheet: Object.fromEntries(['appearance', 'personality', 'speech', 'background', 'dating'].map((k) => [k, String(x.sheet?.[k] ?? '').slice(0, 1500)]).filter(([, v]) => v)), wants: String(x.wants ?? '').slice(0, 80), wish: wishOf(String(x.wish ?? '').toLowerCase().trim()) ? String(x.wish).toLowerCase().trim() : '', opener: String(x.opener ?? '').slice(0, 300),
        cx: catOf(x, data()), ...(posOf(x.pos) ? { pos: posOf(x.pos) } : {}), orient: keys(ORIENT).includes(low(x.orient)) ? low(x.orient) : 'open', crossed: x.crossed && String(x.crossed).toLowerCase() !== 'null' ? line1(x.crossed).slice(0, 60) : '', desires: (Array.isArray(x.desires) ? x.desires : []).map((k) => String(k).toLowerCase().trim()).filter((k) => keys(DESIRES).includes(k)).slice(0, 5),
        info: String(x.secret?.info ?? '').slice(0, 400), talking: x.secret ? clamp(Math.round(Number(x.secret.talking)) || 0, 0, 9) : Math.floor(Math.random() * 5), exes: String(x.secret?.exes ?? '').slice(0, 200), ...(x.lucky ? { lucky: true } : {}), ...(x.mine ? { mine: true } : {}), ...(Number.isInteger(x.pic) ? { pic: x.pic } : {}), ...(Number.isInteger(x.bot) ? { bot: x.bot } : {}) };
}
// one card's texts go to the translator in a single request, cut apart again at a marker line; if the marker does not survive, each goes alone
const CUT = '\n@@@\n';
async function dispAll(list) {
    const ts = list.map((x) => String(x ?? '').trim()), idx = ts.map((t, i) => (t ? i : -1)).filter((i) => i >= 0), out = ts.map(() => '');
    if (idx.length > 1) { const got = String(await disp(idx.map((i) => ts[i]).join(CUT)) ?? '').split(/\s*@\s?@\s?@\s*/); if (got.length === idx.length && got.every((x) => x.trim())) { idx.forEach((i, n) => { out[i] = got[n].trim(); }); return out; } }
    await Promise.all(idx.map(async (i) => { out[i] = await disp(ts[i]); })); return out;
}
async function showCards(cards) { if (trOn() || foreign()) await Promise.all(cards.map(async (c) => { const ks = ['name', 'bio', 'job', ...(trOn() ? ['opener'] : []), 'crossed', 'info', 'exes', 'likes', 'dislikes', 'ideal', 'badges', 'vitals', 'prompts', 'poll', 'friend'], vs = await dispAll(ks.map((k) => c[k])); c.v = { ...Object.fromEntries(ks.map((k, i) => [k, vs[i]]).filter(([, v]) => v)), ...(c.v ?? {}) }; })); return cards; }
// how well the two fit, as the number the card shows: his turn-ons and turn-offs against my traits, steady per card
const fitOf = (c, d) => c.on.filter((k) => d.me.tags.includes(k)).length - c.off.filter((k) => d.me.tags.includes(k)).length;
// 💘 wanting the same thing from Fling helps; wanting opposite things (slow and real vs. fast and physical, or a paid arrangement) hurts
const WISH_SIDE = { now: 'fast', hot: 'fast', slow: 'slow', friend: 'slow', deal: 'deal' };
const wishFit = (c, d) => { const a = WISH_SIDE[d.me.wish], b = WISH_SIDE[c.wish]; if (!a || !b) return 0; if (c.wish === d.me.wish) return .06; if (a === b) return .02; return a === 'deal' || b === 'deal' ? -.06 : a === 'slow' ? -.07 : -.04; };
// 🎯 hobbies we share
const hobbyFit = (c, d) => Math.min(2, (c.hobbies ?? []).filter((k) => !hid(d, 'hobby') && (d.me.hobbies ?? []).includes(k)).length);
const compatOf = (c, d) => clamp((oriOn() && posClash(c, d) ? 44 : 62) + 4 * clamp(lookFit(c, d), -2, 3) + Math.round(wishFit(c, d) * 130) + 4 * hobbyFit(c, d) + 10 * (c.on.filter((k) => d.me.tags.includes(k)).length - c.off.filter((k) => d.me.tags.includes(k)).length) + [...String(c.id)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 13, 31, 99);
// (never reviewed counts as the grey fail gem, 3.0, not as no gem at all)
// 🎲 does he like me back: decided once when his card is dealt, with no AI call — a weighted die from how well we fit, our tiers, my profile and what men who met me said
const likeOdds = (c, d) => clamp(pickyOf(c) * ((.15 + (['now', 'hot'].includes(c.wish) ? .07 : c.wish === 'slow' ? -.06 : 0) + (buzz(d) ? .05 : 0)) * play().odds - (oriOn() && posClash(c, d) ? .1 : 0) + .14 * Math.min(1, fitOf(c, d)) + wishFit(c, d) + .03 * hobbyFit(c, d) + (() => { const sc = d.judge?.score ?? 3.0; return (sc >= PASS ? .03 : -.06) + clamp((sc - (Number(c.rating) || handleScore(c.name))) * .22, -.3, .2); })() + .12 * fullness(d) - (aliasOn(d) ? .05 : 0) + (ratedMe(d).length ? (ratedAvg(d) - 3) * .04 : 0)), .05, .85);
// 🧊 how choosy he is, fixed once per card: the same profile wins one man easily and barely reaches another
const pickyOf = (c) => (c.picky ??= Math.round((.55 + Math.random() * .7) * 100) / 100);
// 🔥 my post made best: for a day, more men notice me
const buzz = (d) => (d?.buzz ?? 0) > now(d);
// the odds for any card, a ranked man's included
const oddsOf = (c, d) => (c.rank ? clamp(((RANK_LIKE[myTier(d)] ?? .05) + .08 * Math.max(0, fitOf(c, d)) + (buzz(d) ? .03 : 0)) * play().odds * (oriOn() && posClash(c, d) ? .6 : 1), .02, .5) : likeOdds(c, d));
function likeRoll(c, d, plus = 0) {
    c.odds0 = clamp(oddsOf(c, d) + plus, c.rank ? .02 : .05, .9); c.liked = intoMe(c, d) && Math.random() < c.odds0; c.shown = c.liked && Math.random() < .3;
    if (!c.shown && Math.random() < (c.liked ? .45 : .08 + VIEW_PULL[myTier(d)])) c.viewed = now(d);
    return c;
}
// n cards to swipe; knock = men who liked you first and write without waiting (the welcome option)
async function gen(n, knock, force = null) {
    const d = data(), u = myName(), t = tasteWords(d), taken = [...Object.values(d.people).map((p) => p.name), ...d.deck.map((x) => x.name), ...(d.passed ?? []).map((x) => x.name)];
    await packReady(); recycle(d);
    // 🎁 the first real search of a chat deals every donated man at once, whomever he is into (his orientation only shows as a tag);
    // after that, donations added later still come in on their own (freshBots)
    // chats from before this mark: a deck still in browse mode was only looked through, anything else was dealt
    if (d.botsDealt === undefined && d.botsSeen) d.botsDealt = !d.deck.some((c) => c.browse);
    // browse cards are about to be replaced by this search, so they do not count as already here
    const here0 = new Set([...d.deck.filter((c) => !c.browse), ...(d.passed ?? []), ...Object.values(d.people)].map((c) => c.botFile).filter(Boolean));
    // 🎁 donated men come a couple per search, like any other card; one with no short card yet gets it written in this same call (kept for every chat)
    const got0 = new Set(d.botsGot ?? []), dealNow = n > 1 && !force, deal = dealNow ? some(pack.bots.filter((b) => !b.lib && okBot(b) && !here0.has(b.file) && !got0.has(b.file) && !blockedBy(d, { botFile: b.file, name: b.name })), BOT_DEAL) : [];
    const need = deal.filter((b) => !cfg().quick?.[b.file]);
    // 📷 one card this time may show no face: his profile picture is something else that says who he is
    const nf = n > 1 && !force && Math.random() < NOPIC_RATE ? Math.floor(Math.random() * n) : -1, nfArt = nf >= 0 && apOn() && cfg().nopicArt !== false;
    taken.push(...(d.blocks ?? []).map((x) => x.name).filter(Boolean));
    taken.push(...deal.map((b) => b.name));
    // what I put in myself waits here until the AI writes his profile once; then he turns up as a card
    const tk = new Set(taken.map((x) => String(x ?? '').trim()));
    const queue = [...d.mine.filter((m) => !m.used), ...pack.bots.filter((b) => b.lib && !(d.libUsed ?? []).includes(b.file)).map((b) => ({ name: b.name, desc: b.brief, avatar: b.file, botFile: b.file }))].filter((m) => !m.name || !tk.has(String(m.name).trim()));
    const own = force ?? (n && queue.length && Math.random() < .5 ? queue[Math.floor(Math.random() * queue.length)] : null), lucky = n && d.lucky, cid = here();
    const res = await ask('You create dating-app profiles for a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

Fling is the dating app of this world. Fit it to the setting: in a present-day setting it is a phone app; in a setting without phones it takes the form that world would have (a matchmaker's letter-book, an enchanted mirror, a guild notice board) and is still called Fling.
${u} is on Fling right now, wherever the story places them. ${u}'s profile: ${meLine(d)}.
${u} is looking for men${d.want.ages.length ? ` in their ${d.want.ages.map((a) => (a === 40 ? '40s or older' : `${a}s`)).join(' or ')}` : ''}. Drawn to: ${list(some(d.want.on, 5))}. Put off by: ${list(d.want.off)} — no card is any of these, ever.${d.want.cond ? ` Conditions ${u} set: ${cut(d.want.condEn || d.want.cond, 300)}.` : ''}
${d.me.area ? `${u} set Fling's search area to "${d.me.areaEn || d.me.area}": the men live there or are there now, and km is how far that is from ${u}.\n` : ''}Learned from ${u}'s swipes — keeps liking: ${list(t.up)}; keeps passing on: ${list(t.down)}.${wishOf(d.me.wish) ? `\n${u} is on Fling for ${wishOf(d.me.wish)[2]}: most of the men want the same, one or two want something else.${d.me.wish === 'deal' ? ` In an arrangement one side gives and the other receives: the men who want one with ${u} are the ones who give the gifts or money, never men looking to be paid themselves.` : ''}` : ''}\nNobody is a copy of ${u}: the men do not share ${u}'s own traits, temperament or looks just because ${u} has them. Opposites attract here — a calm man for a lively ${u}, a loud one for a quiet ${u}, a different face from ${u}'s — and at least one card is a type ${u} never asked for but could fall for at first sight.

Invent ${n ? `${n} men ${u} could come across` : own ? 'the man described below' : `the ${knock || 'men'} asked for in "knocks" below`}: background people who live in this world, near where ${u} is now, none of them anyone from the story so far (not: ${list(taken)}). ${n ? `Three lean toward what ${u} is drawn to and has been liking; two are different on purpose. ` : ''}Model each on a recognisable kind of figure from well-known dramas, films, novels or games of this genre, the sort a fan would place at once, with a new name and a life of his own; no existing character appears as himself. Names, jobs, money and details belong to this world. The story decides only the world itself (its era, rules and what exists in it), not who these men are: do not build them around the story's own plot, workplace, organisations, themes or recent scenes. At most one card has a job or life that touches the places and people of the recent story; the rest come from all over that world's everyday life, each from a different trade, class, neighbourhood and walk of life, the wider the spread the better. They are strangers: none of them knows anything about ${u}'s private life, the main characters' secrets, or what has happened in the story. Fling is adults-only: every man is 20 or older. Flirts, players, smooth talkers, shy ones, lonely ones and sincere ones all mix, and they want to be liked: bios and openers are friendly and inviting, never cold or rude unless that is truly who he is. ${flawLine()} Bios read like real dating-profile lines, no two built the same way: a small fact, a preference, a joke at his own expense, a mild demand. Never a sales pitch, a list of virtues, a promise to treat them well, or a wink about what he is like in bed.${own ? `\nOne of the cards is this specific person, fitted into this world but keeping his name, looks and nature; mark him "mine":true — ${own.name}: ${cut(own.descEn || own.desc, 1500)}${own.avatar ? (own.look ? ` (he has his own photo, which shows: ${cut(own.look, 600)} — his looks follow the photo)` : ' (he has his own photo; take his looks only from this description)') : ''}${own.ref ? `\n[Reference the user linked for him — draw his background, the people and places he belongs to, and details from it where they fit]\n${cut(own.ref, 8000)}\n[/Reference]` : ''}` : ''}${lucky ? `\nOne of the cards is an unusually strong fit for everything ${u} is drawn to; mark him "lucky":true.` : ''}
${originLine()}${packText(d, taken)}${nf >= 0 ? `\n\nCard number ${nf + 1} is a man who shows no face on Fling: his profile picture is something else that says who he is — a mirror selfie with the phone over his face, his hand on a steering wheel with a watch, a gym or summit shot from behind, a sunset or the sea, flowers, a golf green, a fish he caught, his dog, a coffee, a whisky glass at a bar, a city at night, a quote card, a plain black square. Pick what fits him, and keep his "rating" low (1.5 to 3.0): no face costs him. Give that card "nopic": what the picture shows, a few words in ${outLang()}${nfArt ? `, and "art": ${ART_JSON} for it (no face visible in it)` : ''}. Every other card has "nopic": null.` : ''}${need.length ? `\n\nAlso write a short card for each of these men, who already exist (they are not among the cards above). ${quickAsk(need)}` : ''}
Write name, job, bio, badges, opener and app.what in ${outLang()}. Keep every card short; no two men alike.
JSON: {"world":"one English sentence naming the setting and era","app":{"what":"what Fling is in this world, under 12 words"},"cards":[${n ? cardJson(u) : ''}]${knock ? `,"knocks":[${knock}${n ? ' in the same card format' : `, each in this card format: ${cardJson(u)} —`} who already swiped right on ${u} and write first without waiting for a match; opener is that first message${oriOn() ? `; each of them is into ${u}, never one whose orient rules ${u} out` : ''}]` : ''}${need.length ? ',"quick":[one short card per existing man, in the short card format]' : ''}}`, noteFor('meet'));
    still(cid);
    const o = jsonOf(res); if (need.length) await quickKeep(o?.quick, need);
    const arr = (v) => (Array.isArray(v) ? v : []).filter((x) => x?.name).slice(0, 6).map((x, i) => [norm(x, i), x]).map(([c, x]) => (String(x.nopic ?? '').trim() && String(x.nopic).toLowerCase() !== 'null' ? noFace(dress(c, d), d, x, nfArt) : dull(dress(c, d), d)));
    const off = new Set(d.want.off ?? []), clean = (l) => l.filter((x) => x.mine || !off.has(x.type)).map((x) => { if (!x.mine) x.tags = x.tags.filter((k) => !off.has(k)); return x; });
    const cards = await showCards(spreadGems(clean(arr(o?.cards)), d)), knocks = await showCards(spreadGems(clean(arr(o?.knocks)).filter((k) => intoMe(k, d)).slice(0, 2), d));
    if (o?.world) { d.world = String(o.world).slice(0, 300); d.worldSolo = !!cfg().solo; }
    if (o?.app?.what) { const what = String(o.app.what).slice(0, 60); d.app = { what, v: await disp(what) || undefined }; }
    if (own) { const mine = cards.find((x) => x.mine) ?? cards.find((x) => x.name === own.name); if (mine) { mine.name = own.name; if (own.avatar) { const i = String(mine.img ?? '').indexOf('/pack/'); if (i >= 0) { let f = ''; try { f = decodeURIComponent(mine.img.slice(i + 6)); } catch (e) { /* odd address */ } d.usedPics = (d.usedPics ?? []).filter((x) => x !== f); } mine.img = own.avatar; delete mine.by; delete mine.faces; } if (own.ref) mine.ref = cut(own.ref, 6000); if (own.botFile) { mine.botFile = own.botFile; (d.libUsed ??= []).push(own.botFile); } else own.used = true; } }
    if (lucky && cards.length) d.lucky = false;
    for (const c of cards) { if (c.mine) { c.liked = intoMe(c, d); c.shown = c.liked && Math.random() < .3; } else likeRoll(c, d, c.lucky ? .3 : 0); }
    if (dealNow && Math.random() < .5) for (const c of poolDeal(d, taken)) cards.splice(Math.floor(Math.random() * (cards.length + 1)), 0, c);
    if (deal.length) {
        const dealt = (deal.map((b, i) => { const x = ranking(d).find((y) => y.bot === b.file); if (x) { const r = rankCard(d, x); if (r) return r; } const c = botCard(b, i); delete c.mine; return likeRoll(c, d); }));   // an ordinary card: passing him lets him come round again
        d.botsGot = [...got0, ...deal.map((b) => b.file)];
        for (const c of dealt) cards.splice(Math.floor(Math.random() * (cards.length + 1)), 0, c);
    }
    for (const k of knocks) { d.people[k.id] = { ...k, like: clamp(12 + 3 * fitOf(k, d) + play().start, 6, 28), msgs: [{ t: k.opener || '…', ...(k.v?.opener ? { v: k.v.opener } : {}) }], status: 'knock', unread: 1, since: now(d), sinceTurn: turnNo() }; if (k.botFile) setTimeout(() => detail(k.id), 0); toast(`💌 ${nm(k)}님이 먼저 연락했어요`, () => goRoom(k.id)); }
    return cards;
}
// 💎 the AI rates the men it invents too kindly: within one search its order stays, but the gems follow Fling's real spread
// (many Bronze, fewer Silver, few Gold, a Diamond rare); locked or faceless photos and the lucky card keep their own score
const GEM_SPREAD = [[.1, 3.0, 3.4], [.5, 3.5, 3.9], [.8, 4.0, 4.3], [.95, 4.4, 4.7], [1, 4.8, 5.0]];
function spreadGems(list, d) {
    const xs = list.filter((c) => !c.mine && !c.lucky && !c.hidePic && !c.stock && Number(c.rating)); if (!xs.length) return list;
    const draw = () => { const u = Math.random(), b = GEM_SPREAD.find(([q]) => u < q); return Math.round((b[1] + Math.random() * (b[2] - b[1])) * 10) / 10; };
    const vals = xs.map(draw).sort((a, b) => a - b), key = (c) => Number(c.rating) + .35 * tasteOf(c, d) + Math.random() * .2;   // my type climbs the order
    xs.map((c) => [key(c), c]).sort((a, b) => a[0] - b[0]).forEach(([, c], i) => { c.rating = vals[i]; });
    return list;
}
// 🎁 a donated man's short card, written the first time a search deals him; kept in the settings, so every chat uses it.
// Without it (or with no AI at all) they show what their cards say; the full sheet still comes after a few turns either way.
function applyQuick(c) {
    // a card made by an earlier 플링 세팅 takes the new one, unless we are already talking
    const q = cfg().quick?.[c.botFile], st = q?.at ?? 1; if (!q || c.full || c.quick === st || (c.quick && c.msgs?.length)) return c;
    const ed = c.ed ?? [], own = pack.bots.find((b) => b.file === c.botFile)?.own ?? {};
    for (const k of ['job', 'bio']) if (q[k] && !ed.includes(k) && !own[k]) { c[k] = q[k]; c.v ??= {}; if (q.v?.[k]) c.v[k] = q.v[k]; else delete c.v[k]; }
    if (q.tags?.length) c.tags = [...q.tags]; if (q.hobbies?.length) c.hobbies = [...q.hobbies]; if (q.wish) c.wish = q.wish;
    if (q.on?.length) { c.on = [...q.on]; c.off = [...(q.off ?? [])]; c.tasted = true; }
    c.quick = st; return c;
}
// the first board page 플링 세팅 made, kept in the settings: every chat whose board is still empty starts from it, in the same language and world
// (본챗과 상관없이: every chat; 이야기의 세계: chats of the same character card; another world writes its own first page)
const seedWorld = () => { const c = ctx(), d = data(false), t = `${cfg().solo ? '' : (c.characters?.[c.characterId]?.avatar ?? c.groupId ?? '')}|${d?.bible ?? ''}`; let h = 7; for (const ch of t) h = (h * 31 + ch.codePointAt(0)) % 1e9; return h; };
const seedKey = () => `${cfg().lang ?? ''}|${trOn() ? 1 : 0}|${cfg().solo ? 'solo' : 'story'}|${seedWorld()}`;
const seedFor = () => { const x = cfg().seedBoard; return x?.o?.posts?.length && x.key === seedKey() ? x : null; };
// 🎁 how many donated men a search brings at most
const BOT_DEAL = 2;
// a donated man's short card: written once from the start of his own sheet, the first time he is dealt; kept in the settings for every chat
const quickSrc = (b) => [cut(String(b.brief ?? '').replace(/\s+/g, ' '), 700), b.pers && `Personality: ${b.pers}`].filter(Boolean).join('\n');
const quickAsk = (bots) => `Each comes with notes from his own character sheet. His card is a faithful condensation of who he is there: keep his nature, voice and situation; nothing about {{user}} in the notes applies here.

${bots.map((b, i) => `#${i} ${b.name}${b.age ? `, ${b.age}` : ''}\n${quickSrc(b)}`).join('\n\n')}

Short card format: {"i":the number,"job":"his job in a few words, in ${outLang()}","bio":"the line he would write on his own Fling profile, short and offhand, in his voice, in ${outLang()}","tags":[3 of: ${keys(TRAITS).join(', ')}],"on":[2 or 3 kinds of people he is drawn to, from the same list],"off":[1 or 2 that put him off, from the same list],"hobbies":[up to 4 of: ${keys(HOBBY).join(', ')}],"wish":"one of: ${WISH.map((w) => w[0]).join(', ')}"}`;
async function quickKeep(list, bots) {
    const q = {};
    for (const x of Array.isArray(list) ? list : []) {
        const b = bots[Number(x?.i)]; if (!b) continue;
        const n = norm({ name: b.name, ...x }, 0), [vj, vb] = await dispAll([n.job, n.bio]);
        q[b.file] = { at: Date.now(), job: n.job, bio: n.bio, tags: n.tags, on: n.on, off: n.off, hobbies: n.hobbies, wish: n.wish, ...(vj || vb ? { v: { ...(vj ? { job: vj } : {}), ...(vb ? { bio: vb } : {}) } } : {}) };
    }
    if (Object.keys(q).length) { cfg().quick = { ...(cfg().quick ?? {}), ...q }; saveCfg(); }
}
// ⚡ 플링 세팅's one call, on the very first setup only: the board's first page, kept for every chat
async function setupRun(board = true) {
    await packReady();
    const d = data(false); if (busy('setup') || !board) return;
    const bots = [];
    const job = begin('setup'); toast('⚡ 게시판 첫 글을 만드는 중이에요');
    const src = quickSrc;
    const evs = Object.keys(EVENTS), ev = evs[Math.floor(Math.random() * evs.length)];
    // with the donated men's cards in the same answer, the page keeps to the usual size so the whole answer fits the preset's length
    const bp = board && boardPrompt(d, { first: true, many: bots.length ? clamp(Number(cfg().boardN) || 8, 3, 15) : Math.max(12, clamp(Number(cfg().boardN) || 8, 3, 15)), all: [], hot: [], ev, sc: null, mem: [], askable: false, rank: false });
    const cardsAsk = bots.length ? `

PART 2 — the donated men. Each man below comes with notes from his own character sheet. His card is a faithful condensation of who he is there: keep his nature, voice and situation; nothing about {{user}} in the notes applies here.

${bots.map((b, i) => `#${i} ${b.name}${b.age ? `, ${b.age}` : ''}\n${src(b)}`).join('\n\n')}

Keep every card short. Card format: {"i":the number,"job":"his job in a few words, in ${outLang()}","bio":"the line he would write on his own Fling profile, short and offhand, in his voice, in ${outLang()}","tags":[3 of: ${keys(TRAITS).join(', ')}],"on":[2 or 3 kinds of people he is drawn to, from the same list],"off":[1 or 2 that put him off, from the same list],"hobbies":[up to 4 of: ${keys(HOBBY).join(', ')}],"wish":"one of: ${WISH.map((w) => w[0]).join(', ')}"}` : '';
    let got = 0, page = false; const key0 = seedKey();
    try {
        const res = board ? await ask(`${BOARD_SYS}${bots.length ? ' You also write short dating-app cards for men who already exist.' : ''}`, `PART 1 — the board's first page.\n${bp.text}${cardsAsk}\n\n${bots.length ? 'Write the short cards first, then the board page: if the answer runs long, the board is what gets cut.\n' : ''}JSON: {${bots.length ? '"cards":[one card per man, in the card format],' : ''}"board":${bp.json}}`, noteFor('board'))
            : await ask('You write short dating-app cards for men who already exist. Answer with JSON only, no other text.', `Fling is a dating app.${cardsAsk.replace('PART 2 — the donated men. ', '')}\n\nJSON: {"cards":[one card per man, in the card format]}`);
        const o = jsonOf(res);
        // the board page, kept untouched (and its translations), so each chat builds its own copy from it without a call
        const bo = board ? o?.board : null;
        if (Array.isArray(bo?.posts) && bo.posts.some((x) => x?.text)) {
            const before = new Set(preSeen.keys()); await preTranslate(bo);
            const tr = [...preSeen.values()].filter((g) => !before.has(g.t) && g.v).map((g) => [g.t, g.v]);
            cfg().seedBoard = { o: bo, ev, tr, key: key0 }; page = true;
        }
        preSeen.clear();
        // a long answer cut short by the preset still gives the cards that made it through
        let list = o?.cards;
        if (!Array.isArray(list)) list = [...String(res ?? '').matchAll(/\{[^{}]*"i"\s*:\s*\d+[^{}]*\}/g)].map((m) => { try { return JSON.parse(m[0].replace(/,\s*\}/, '}')); } catch (e) { return null; } }).filter(Boolean);
        const q = {};
        for (const x of list) {
            const b = bots[Number(x?.i)]; if (!b) continue;
            const n = norm({ name: b.name, ...x }, 0), [vj, vb] = await dispAll([n.job, n.bio]);
            q[b.file] = { at: Date.now(), job: n.job, bio: n.bio, tags: n.tags, on: n.on, off: n.off, hobbies: n.hobbies, wish: n.wish, ...(vj || vb ? { v: { ...(vj ? { job: vj } : {}), ...(vb ? { bio: vb } : {}) } } : {}) };
        }
        got = Object.keys(q).length;
        if (got) cfg().quick = { ...(cfg().quick ?? {}), ...q };
        saveCfg();
        if (!got && !page) throw new Error('empty');
        if (got) await mend();
        toast(`⚡ 세팅 끝! ${[page ? '게시판 첫 글' : '', got ? `기부 캐릭터 ${got}명 프로필` : ''].filter(Boolean).join(' · ')}이 준비됐어요`);
    } catch (e) { toast(`⚡ 세팅을 못 마쳤어요. 설정 맨 위 「플링 세팅」에서 다시 할 수 있어요`); }
    done('setup', job); if (ui.open) render();
}
// ⚡ donated men with no short card yet (setup done before they came, or a cut-off answer): made on their own, once a session
let quickTried = false;
function quickMissing() {
    quickTried = true;   // nothing is called on its own any more: a donated man without a short card gets it the first time a search deals him
}
// ⚡ 플링 세팅: four taps set the defaults for every chat; one call, on the very first setup only, writes the board's first page
const SPICE = { mild: ['🍬 순한맛', { tone: 'mild', heat: 3, flaw: 'few', surfy: 'mild' }], normal: ['🌶️ 기본', { tone: 'normal', heat: 5, flaw: 'some', surfy: 'normal' }], hot: ['🔥 매운맛', { tone: 'hot', heat: 8, flaw: 'many', surfy: 'wild' }] };
const SPEED = { serious: ['🐢 천천히', 'serious'], normal: ['🚶 보통', 'normal'], fun: ['🚀 빠르게', 'fun'] };
// every question of 플링 세팅, with what each answer shows; the 🎲 dice picks one of each
const SU_Q = {
    world: ['🌍 어떤 세계의 사람들을 만날까요?', [['story', '📖 지금 이야기의 세계'], ['solo', '🔌 본챗과 상관없이']], '지금 이야기의 세계: 본챗 카드와 이야기를 읽고 그 세계에 사는 사람들이 나와요. 본챗과 상관없이: 현대 도시의 평범한 데이팅 앱이에요'],
    sex: ['🙋 나는', [['f', '👩 여자'], ['m', '👨 남자']], '상대가 나를 어떻게 보는지, 게시판 · 서핑에서 누가 말을 거는지가 달라져요'],
    ori: ['🏳️ 지향 · 포지션 표시', [['off', '🙅 안 함'], ['on', '🏳️‍🌈 표시']], '켜면 상대에게 이성애 · 동성애 · 양성애 · 미정과 포지션이 붙고, 지향이 안 맞으면 이어지지 않아요'],
    pos: ['🛏 내 포지션', [['top', '⬅️ 왼'], ['bottom', '➡️ 른'], ['switch', '🔄 리버스'], ['any', '🤷 상관없음']], '상대 포지션이 정해져 있으면 같은 쪽끼리는 궁합과 이어질 확률이 내려가요'],
    lang: ['💬 남자들이 쓰는 말', [['한국어', '가 한국어'], ['English', 'A English'], ['日本語', 'あ 日本語']], '남자들이 문자 · 게시판 글을 쓰는 언어예요. 설정에서 다른 언어를 직접 적을 수도 있어요'],
    spice: ['🌶 맵기', Object.entries(SPICE).map(([k, v]) => [k, v[0]]), '말투 수위 · 달아오른 정도를 한 번에 정해요. 결점 남자 · 서핑 상대도 같이 맞춰져요'],
    speed: ['⏱ 속도', Object.entries(SPEED).map(([k, v]) => [k, v[0]]), '천천히: 까다롭고 호감이 느리게 올라요. 빠르게: 쉽게 이어지고 약속도 빨리 잡혀요'],
    flaw: ['🃏 결점 숨긴 남자', [['few', '😇 적게'], ['some', '😏 가끔'], ['many', '😈 자주']], '번듯한 프로필 뒤에 잠수 · 거짓말 · 몰래 애인 같은 결점을 숨긴 남자가 섞이는 정도예요. 대화하다 보면 드러나요'],
    surfy: ['🌊 서핑 상대', [['mild', '🌸 순하게'], ['normal', '🌊 보통'], ['wild', '☠️ 막장']], '랜덤챗 서핑에서 만나는 사람들이에요. 막장이면 거의 다 쓰레기거나 갑자기 돌변해요'],
    block: ['🚫 선 넘으면 상대가 차단', [['on', '✅ 켬'], ['off', '❌ 끔']], '켜면 계속 매달리거나 무례할 때 상대가 나를 차단할 수 있어요. 끄면 경고까지만 해요'],
    welcome: ['💌 모르는 사람이 먼저 말 걸기', [['on', '🔔 켬'], ['off', '🔕 끔']], '켜면 본편 답이 온 뒤 가끔 나를 먼저 좋아한 사람이 말을 걸어요 (그때 AI 호출 1번)'],
    prof: ['🪪 이 챗의 내 프로필', [['self', '✍️ 직접 쓸게요'], ['dice', '🎲 주사위로 채우기'], ['book', '📚 로어북으로 만들기']], '주사위: AI 없이 성향 검사를 무작위로 골라 채워요. 로어북: 페르소나 · 채팅 · 캐릭터 로어북에서 나에 대한 내용을 읽어 채워요 (AI 호출 1번)'],
};
// 📚 the lorebook that is most likely about me: the persona's, then this chat's, then the character's
const myBookAuto = () => { const c = ctx(), ch = c.characters?.[c.characterId]; return c.powerUserSettings?.persona_description_lorebook || c.chatMetadata?.world_info || ch?.data?.extensions?.world || ''; };
function setupView(d) {
    const s = cfg(), su = (ui.su ??= { world: s.worldPicked ? (s.solo ? 'solo' : 'story') : 'solo', sex: s.sex ?? mySex(d), ori: s.orient ? 'on' : 'off', pos: s.pos || 'any', lang: s.lang, spice: Object.keys(SPICE).find((k) => SPICE[k][1].tone === s.tone) ?? 'normal', speed: Object.keys(SPEED).find((k) => SPEED[k][1] === s.play) ?? 'normal', flaw: s.flaw ?? 'some', surfy: s.surfy ?? 'normal', block: s.block === false ? 'off' : 'on', welcome: s.welcome ? 'on' : 'off', prof: 'self' });
    const q = (k) => `<p class="ft-label" data-tip="${esc(SU_Q[k][2] ?? '')}">${SU_Q[k][0]}</p>${chips(`su-${k}`, SU_Q[k][1].filter(([x]) => k !== 'prof' || x !== 'book' || myBookAuto()), (x) => su[k] === x)}`;
    const n = pack.bots.filter((b) => !b.lib && okBot(b)).length, once = !!s.setupDone, call = setupCalls();
    return { head: `<span class="ft-logo">fling</span>`, body: `<div class="ft-empty ft-first ft-setup"><h3>⚡ 플링 세팅</h3><p class="ft-sys">${once ? '바꿀 것만 고르면 돼요' : '처음 한 번만 하면 모든 챗에 그대로 남아요'}</p>
<button class="ft-chip" data-act="su-dice" data-tip="성별 · 세계를 뺀 나머지를 무작위로 골라요. 마음에 안 드는 것만 바꾸면 돼요">🎲 전부 주사위</button>
${['world', 'sex', 'ori', ...(su.ori === 'on' ? ['pos'] : []), 'lang', 'spice', 'speed', 'flaw', 'surfy', 'block', 'welcome', ...(d ? ['prof'] : [])].map(q).join('\n')}
<button class="ft-cta wide" data-act="su-go">${busy('setup') ? '만드는 중…' : call ? '⚡ 세팅하고 시작' : once ? '저장하기' : '시작하기'}</button>${call ? `<small class="ft-sys">게시판 첫 글을 만들어요 (처음 한 번만 AI 호출 1번)</small><button class="ft-quiet" data-act="su-lite">호출 없이 그냥 둘러볼래요</button>` : ''}</div>` };
}
// the AI is called only on the very first setup, and only while the donated men still lack their short cards; after that it just saves
const setupCalls = () => !cfg().setupDone && !cfg().seedBoard;   // only the very first setup calls (the board's first page); never again after
function setupSave() {
    // the first time every answer counts; later only what I changed, so fine settings made since are kept
    const s = cfg(), su = ui.su ?? {}, all = !s.worldPicked, did = (k) => all || (su.touched ?? []).includes(k);
    if (did('world')) s.solo = su.world === 'solo';
    const d = data(false);   // the open chat follows what was just picked; other chats keep their own choice
    if (did('sex')) { s.sex = su.sex === 'm' ? 'm' : 'f'; if (d?.me) delete d.me.sex; }
    if (did('ori') || did('pos')) { s.orient = su.ori === 'on'; s.pos = s.orient && su.pos && su.pos !== 'any' ? su.pos : ''; if (d?.me) delete d.me.pos; }
    if (did('spice')) Object.assign(s, SPICE[su.spice]?.[1] ?? {});
    if (did('speed')) s.play = SPEED[su.speed]?.[1] ?? s.play;
    if (did('lang') && su.lang) s.lang = su.lang;
    if (did('flaw') || did('spice')) s.flaw = su.flaw ?? s.flaw;
    if (did('surfy') || did('spice')) s.surfy = su.surfy ?? s.surfy;
    if (did('block')) s.block = su.block !== 'off';
    if (did('welcome')) s.welcome = su.welcome === 'on';
    // 🪪 this chat's own profile: dice fills it with no call, a lorebook writes it with one
    if (d && su.prof === 'dice') { applyQuiz(d, QUIZ.map((x) => Math.floor(Math.random() * x[1].length))); toast('🎲 주사위로 내 프로필을 채웠어요 · 나 탭에서 고칠 수 있어요'); }
    else if (d && su.prof === 'book' && myBookAuto()) { ui.myBook = myBookAuto(); later0(meFromBook); }
    s.worldPicked = true; s.setupDone = true; ui.setup = false; ui.su = null; saveCfg(); if (d) save(); try { setStory(); } catch (e) { /* no chat yet */ }
}
// test view: the donated characters straight from their card files, no AI involved
const botCard = (b, i) => applyQuick(Object.assign(norm({ name: b.name, age: b.age, job: b.job, height: b.height, likes: b.likes, dislikes: b.dislikes, km: 1 + Math.floor(Math.random() * 9), bio: b.notes || b.pers, core: b.brief }, i), b.appear ? { appear: b.appear } : {}, b.cardVit?.length ? { cardVit: b.cardVit } : {}, { on: [], off: [], ...(botImg(b) ? { img: botImg(b) } : {}), botFile: b.file, ...(b.orient ? { orient: b.orient } : {}), ...(b.pos ? { pos: b.pos } : {}), ...(b.ko ? { v: { ...b.ko } } : {}), ...(b.pics?.length ? { pics: b.pics.map(fileUrl) } : {}), mine: true, ...(b.by ? { by: b.by } : {}), ...(b.link ? { link: b.link } : {}) }));
// 🏆 Fling's weekly popularity ranking: no AI call, just a fresh random draw each Fling week from the donated men and the best-rated men on Fling.
// Ranked men turn up now and then among new cards; they are hard to get (the lower my tier, the harder), and they know they are ranked.
const weekOf = (d) => Math.floor(now(d) / (7 * DAY));
const RANK_LIKE = { stone: .04, bronze: .07, silver: .11, gold: .18, dia: .28 };
// it opens once my profile has been judged: the men on it are measured against my own tier (a ranked man is harder to get the lower I stand)
// it moves every few Fling hours: a few climb, a few slip, one or two drop out and newcomers come in; my taste gives its men a lift
const RANK_SLOT = 6 * HOUR;
function ranking(d) {
    if (!d?.judge) return [];
    const slot = Math.floor(now(d) / RANK_SLOT), r0 = d.rank;
    if (r0?.slot === slot && r0.list?.length) return r0.list;
    const key = (x) => x.bot || x.id || x.en;
    const pool = [...pack.bots.filter((b) => !b.lib && okBot(b) && b.name).map((b) => ({ bot: b.file, name: b.name, en: b.cardName || b.name, age: b.age, t: tasteOf(b, d) })),
        ...menOnFling(d).filter((m) => (Number(m.rating) || 0) >= 4.4).map((m) => ({ id: m.id, name: nm(m), en: m.name, age: m.age, t: tasteOf(m, d) }))]
        .filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i);
    const prev = (r0?.list ?? []).map((x) => ({ ...x, ...(pool.find((y) => key(y) === key(x)) ?? {}), fresh: false, ok: pool.some((y) => key(y) === key(x)) })).filter((x) => x.ok);
    // how many leave: everyone the first time, a couple each slot, more when a new Fling week starts
    const out = !prev.length ? prev.length : r0?.wk !== weekOf(d) ? 4 : 1 + Math.floor(Math.random() * 2);
    const keep = [...prev].sort(() => Math.random() - .5).slice(0, Math.max(0, prev.length - out));
    const take = (xs) => { let w = xs.reduce((n, x) => n + Math.max(.3, 1 + .6 * x.t), 0) * Math.random(); for (const x of xs) { w -= Math.max(.3, 1 + .6 * x.t); if (w <= 0) return x; } return xs.at(-1); };
    while (keep.length < 10) { const left = pool.filter((x) => !keep.some((y) => key(y) === key(x))); if (!left.length) break; keep.push({ ...take(left), fresh: true }); }
    const score = (x) => (x.fresh ? 3 + Math.random() * 4 : 11 - (x.n ?? 10)) + (Math.random() - .5) * 5 + .8 * x.t;
    const list = keep.map((x) => [score(x), x]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(([, x], i) => { const { ok, t, fresh, mv, ...y } = x; return { ...y, n: i + 1, ...(fresh && prev.length ? { fresh: true } : !fresh && x.n !== i + 1 ? { mv: x.n - (i + 1) } : {}) }; });
    d.rank = { wk: weekOf(d), slot, list }; save(); return list;
}
const rankFor = (d, c) => (c?.browse ? 0 : ranking(d).find((x) => (c.botFile && x.bot === c.botFile) || (x.id && x.id === c.id) || x.en === c.name)?.n ?? 0);
// a ranked donated man as a card: not the easy donated-browse card, but a hard one
function rankCard(d, x) {
    const b = pack.bots.find((y) => y.file === x.bot); if (!b) return null;
    const c = botCard(b, 0); delete c.mine; c.shown = false; c.rank = x.n; c.rating = 4.8 + Math.random() * .2;
    c.odds0 = oddsOf(c, d); c.liked = intoMe(c, d) && Math.random() < c.odds0;
    return c;
}
// 😬 what a pushy run looks like from his side, counted without any AI: texts into his silence, a date asked again after a no, gifts piling up
function pushLine(p, d) {
    const u = myName(), real = p.msgs.filter((m) => !m.sys), lastHim = real.findLastIndex((m) => !m.me), run = real.slice(lastHim + 1).filter((m) => m.me && m.kind !== 'skip').length;
    const noDates = real.filter((m) => m.me && m.kind === 'date' && m.st === 'no').length, gifts = real.slice(-8).filter((m) => m.me && /gift of|sent you \d+ rubies/.test(m.t ?? '')).length;
    const bits = [run >= 3 ? `${u} has sent you ${run} texts in a row without an answer from you` : '', noDates >= 2 ? `${u} has asked you out ${noDates} times after you said no` : '', gifts >= 2 ? `${u} keeps sending rubies, as if to buy your interest` : '', (d.zaps?.[p.id] ?? 0) > 1 ? `${u} sent you more than one Super Like` : ''].filter(Boolean);
    return bits.length ? `What you notice: ${bits.join('; ')}. React to it as you would${p.like < 30 ? ' — it reads as pushy' : ''}.` : '';
}
// 🚫 a man who blocked me stays gone: no new card, no reaching out, no rematch from the ranking or the board
const blockedBy = (d, c) => [...Object.values(d?.people ?? {}).filter((p) => p.blocked), ...(d?.blocks ?? [])].some((p) => (c.id && p.id === c.id) || (c.botFile && p.botFile === c.botFile) || (c.name && p.name === c.name));
// remembered apart from the room, so leaving it does not lift the block; undone when his answer is taken back or deleted
const unblock = (d, p) => { delete p.blocked; d.blocks = (d.blocks ?? []).filter((x) => x.id !== p.id); };
// 📌 one pinned man comes back now and then among new cards, and decides about me afresh
function pinDrop(d) {
    if (d.royal || !(d.pins ?? []).length || Math.random() > .35) return;
    const around = (c) => [...d.deck, ...Object.values(d.people)].some((x) => x.id === c.id);
    const c0 = d.pins.find((x) => !around(x) && !blockedBy(d, x)); if (!c0) return;
    const c = { ...JSON.parse(JSON.stringify(c0)), pinned: true }; likeRoll(c, d);
    d.passed = (d.passed ?? []).filter((x) => x.id !== c.id); d.deck.splice(Math.min(1, d.deck.length), 0, c);
}
// now and then, among new cards, one ranked man who is not around yet
function rankDrop(d) {
    if (d.royal || Math.random() > .2) return;
    const here0 = (x) => [...d.deck, ...(d.passed ?? []), ...Object.values(d.people)].some((c) => (x.bot && c.botFile === x.bot) || (x.id && c.id === x.id));
    const x = ranking(d).filter((y) => y.bot && !here0(y) && !blockedBy(d, { botFile: y.bot }))[0]; if (!x) return;
    const c = rankCard(d, x); if (c) d.deck.splice(1 + Math.floor(Math.random() * Math.max(1, d.deck.length)), 0, c);
}
// a donated card added after I looked through them comes to the front of that deck on its own
async function freshBots(d) {
    if (!d.botsSeen) return false;
    const met = new Set(Object.values(d.people).map((p) => p.botFile)), seen = new Set(d.botsSeen ?? [...d.deck, ...Object.values(d.people)].map((c) => c.botFile).filter(Boolean));
    const browse = d.deck.some((c) => c.browse); if (!browse) return false;
    const fresh = pack.bots.filter((b) => !b.lib && okBot(b) && !seen.has(b.file) && !met.has(b.file)).map((b, i) => { const c = likeRoll(botCard(b, i), d); if (browse) c.browse = true; else delete c.mine; return c; });
    d.botsSeen = [...seen, ...fresh.map((c) => c.botFile)];
    if (!fresh.length) return false;
    d.deck.unshift(...fresh); toast(`🎁 새 기부 캐릭터 ${fresh.length}명이 들어왔어요`);
    return true;
}
async function showBots(d) {
    await packReady();
    const have = new Set(Object.values(d.people).map((p) => p.botFile));
    // the newest donations first; looking through them without the AI knows nothing of the ranking
    d.deck = pack.bots.filter((b) => !b.lib && okBot(b) && !have.has(b.file) && !blockedBy(d, { botFile: b.file, name: b.name })).reverse().map((b, i) => Object.assign(likeRoll(botCard(b, i), d), { browse: true }));
    d.botsSeen = pack.bots.filter((b) => !b.lib).map((b) => b.file);
    if (!d.deck.length) toast('보여 줄 봇카드가 없어요');
}
// now and then one of the men I passed on shows up among the new ones
function comeBack(d) {
    const pool = (d.passed ?? []).filter((x) => !Object.values(d.people).some((p) => p.name === x.name) && !blockedBy(d, x) && !looksOf(x).some((k) => (d.want?.off ?? []).includes(k)) && !(d.want?.off ?? []).includes(x.type)); if (!pool.length || Math.random() > .4) return;
    const c = pool[Math.floor(Math.random() * pool.length)]; d.passed = d.passed.filter((x) => x !== c);
    const c2 = { ...c, again: true }; if (!c2.liked) likeRoll(c2, d); d.deck.splice(1 + Math.floor(Math.random() * d.deck.length), 0, c2);
}
// 📚 the names of all lorebooks, for the reference picker
async function loreBooks() {
    ui.lore = { books: null };
    let names = [];
    try { const wi = await import('/scripts/world-info.js'); names = [...(wi.world_names ?? [])]; } catch (e) { /* older build */ }
    if (!names.length) try { const r = await fetch('/api/settings/get', { method: 'POST', headers: ctx().getRequestHeaders(), body: '{}' }); names = (await r.json())?.world_names ?? []; } catch (e) { /* no list */ }
    ui.lore = { books: names }; if (!names.length) toast('로어북을 못 찾았어요'); render();
}
// 📎 a lorebook or a character card linked as reference for the profile the AI writes
const refPick = (c) => `<div class="ft-ref"><p class="ft-label" data-tip="고른 로어북 · 카드를 AI가 참고해서 이 사람 프로필을 만들어요. 안 골라도 돼요">📎 참고 연결 (선택)</p><label class="ft-field col"><span>로어북 (월드 인포)</span><select data-ref="book"><option value="">${ui.lore?.books ? '없음' : '불러오는 중…'}</option>${(ui.lore?.books ?? []).map((x) => `<option value="${esc(x)}"${ui.ref?.book === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label><label class="ft-field col"><span>캐릭터 카드</span><select data-ref="card"><option value="">없음</option>${(c.characters ?? []).map((x, i) => `<option value="${i}"${ui.ref?.card === String(i) ? ' selected' : ''}>${esc(nm(x))}</option>`).join('')}</select></label></div>`;
async function refText() {
    const c = ctx(), r = ui.ref ?? {}, out = [];
    if (r.book) try { const book = await c.loadWorldInfo(r.book); const t = Object.values(book?.entries ?? {}).filter((e) => !e.disable && e.content).map((e) => `## ${e.comment || (e.key ?? []).join(', ')}\n${e.content}`).join('\n'); if (t) out.push(`Lorebook "${r.book}":\n${t}`); } catch (e) { /* book gone */ }
    const ch = r.card !== undefined && r.card !== '' ? c.characters?.[Number(r.card)] : null;
    if (ch) out.push(`Character card "${ch.name}":\n${[ch.description, ch.personality, ch.scenario].filter(Boolean).join('\n')}`);
    return cut(out.join('\n\n'), 12000);
}
// 🧸 a character I put in: one AI call writes his card now, and he is first in the deck
async function makeOwn(key) {
    const d = data(); if (!d || busy('find')) return;
    await packReady();
    let item = null;
    if (key.startsWith('m:')) { const m = d.mine[Number(key.slice(2))]; if (m && !m.used) item = m; }
    else { const x = lib().bots.find((y) => y.id === key.slice(2)), b = x && pack.bots.find((y) => y.lib && y.file === x.img); if (b && !(d.libUsed ?? []).includes(b.file)) item = { name: b.name, desc: b.brief, avatar: b.file, botFile: b.file }; }
    if (!item) return;
    const job = begin('find'), cid = here(); ui.edit = ''; ui.view = 'meet'; ui.match = ''; render();
    try { const cards = await gen(1, '', item); const him = cards.find((c) => c.mine) ?? cards[0]; if (him) { d.deck = [him, ...d.deck.filter((c) => c.id !== him.id)]; toast(`🧸 ${nm(him)}님 카드가 나왔어요`); } else toast('카드를 못 만들었어요. 한 번 더 눌러 주세요'); }
    catch (e) { toast(`못 만들었어요: ${e?.message ?? e}`); }
    done('find', job); if (here() === cid) save(); render();
}
// 🎁 the donated characters, straight from their files: looking through them never calls the AI
async function findBots() {
    const d = data(); if (!d || busy('find')) return;
    const job = begin('find'); render(); await showBots(d); done('find', job); ui.more = false; save(); render();
}
async function findPeople() {
    const d = data(); if (!d || busy('find')) return;
    if (!d.judge) { ui.view = 'me'; ui.edit = 'judge'; toast('🧐 프로필 심사를 먼저 받아 주세요'); return render(); }
    const free = findsLeft(d) > 0; if (!free && d.rubies < COST.find) return toast('오늘 무료 찾기를 다 썼어요. 루비가 모자라요');
    if (cfg().lite) { delete cfg().lite; saveCfg(); }   // searching with the AI: the donated men may get their short cards next time
    const job = begin('find'), cid = here(); render();
    try { const cards = await gen(5, d.royal ? '' : d.boost || evOn('more', d) ? 'two or three more men' : cfg().welcome ? 'zero to two more men' : ''); d.boost = false; if (cards.length) { d.deck = cards; comeBack(d); rankDrop(d); pinDrop(d); if (free) d.finds.n++; else d.rubies -= COST.find; } else toast('사람을 못 찾았어요. 한 번 더 눌러 주세요.'); }
    catch (e) { toast(`못 찾았어요: ${e?.message ?? e}`); }
    done('find', job); ui.more = false; if (here() === cid) save(); render(); badge();
}

// swiping teaches Fling what you go for; a like only becomes a match when he is drawn to you too
// he joins the chat list; cold = he never liked you and you paid to reach him anyway
function matchWith(c, d, cold = false, boost = 0) {
    const fit = fitOf(c, d);
    // 🎉 a man who rarely likes back (ranked, far above my tier, or slim odds) and who said yes anyway
    const hard = !!c.rank || (c.odds0 != null && c.odds0 < .2);
    d.people[c.id] = { ...c, like: cold ? clamp(6 + play().start, 3, 12) : clamp(9 + 3 * Math.min(1, fit) + boost + play().start - (aliasOn(d) ? 2 : 0), 5, 28), msgs: [], status: 'match', unread: 0, at: Date.now(), since: now(d), sinceTurn: turnNo(), ...(cold ? { cold: true } : {}), ...(hard ? { hardWon: true } : {}) };
    d.pins = (d.pins ?? []).filter((x) => x.id !== c.id); delete d.people[c.id].browse; delete d.people[c.id].pinned;
    if (!cold && c.opener && (c.shown || Math.random() < .5)) { d.people[c.id].msgs.push({ t: c.opener, ...(c.v?.opener ? { v: c.v.opener } : {}) }); d.people[c.id].unread = 1; }
    ui.match = c.id;
}
function swipe(yes, sure = false, note = null) {
    const d = data(), c = d?.deck?.[0]; if (!c) return;
    if (sure) { if (d.rubies < COST.zap) return toast('루비가 모자라요'); d.rubies -= COST.zap; }
    for (const k of c.tags) d.taste[k] = (d.taste[k] ?? 0) + (yes ? 1 : -1);
    if (c.type) d.taste[c.type] = (d.taste[c.type] ?? 0) + (yes ? 2 : -2);
    tick(d, 1, 3); activeMe(d); ui.zap = false;
    learnLook(d, c, yes); const launch = fly(yes); d.deck.shift(); ui.more = false; ui.dealt = true; d.undo = yes ? null : c; d.cold = null;
    if (!yes && !(c.mine && /^bots\//.test(c.botFile ?? '')) && !c.kept) d.passed = [...(d.passed ?? []).filter((x) => x.id !== c.id), c].slice(-20);
    if (yes) poolKeep(c);
    if (yes) {
        let liked = c.liked ?? (c.liked = intoMe(c, d) && Math.random() < oddsOf(c, d));
        if (sure && !liked) { d.zaps ??= {}; const n = d.zaps[c.id] = (d.zaps[c.id] ?? 0) + 1; liked = intoMe(c, d) && Math.random() < clamp(oddsOf(c, d) * (n > 1 ? .6 : 1.1) + (n > 1 ? 0 : .03), 0, .6); if (liked) c.liked = true; }
        if (liked) matchWith(c, d, false, sure ? 5 : 0);
        else if (sure) { d.passed = [...(d.passed ?? []).filter((x) => x.id !== c.id), c].slice(-20); toast(`⚡ ${nm(c)}님이 슈퍼 라이크를 봤지만 아직 답이 없어요`); }
        if (sure && note && d.people[c.id]) { const p = d.people[c.id]; p.msgs = [{ ...note, t: `[sent with a Super Like] ${note.t}`, v: note.v ?? note.t, zap: true }]; p.unread = 0; setTimeout(() => reply(c.id), 0); }
        else if (!d.people[c.id] && !sure) d.cold = c;  // no answer from him: pay to write anyway, or move on
    }
    save(); render(); launch();
}
function coldGo(pay) {
    const d = data(), c = d?.cold; if (!c) return;
    if (pay && !d.people[c.id]) {
        if (blockedBy(d, c)) { d.cold = null; save(); render(); return toast('차단당한 사람이에요'); }
        if (d.rubies < COST.zap) return toast('루비가 모자라요'); d.rubies -= COST.zap;
        if (intoMe(c, d) && Math.random() < clamp(oddsOf(c, d) * .9 + .05, .04, .6)) matchWith(c, d, true);
        else { d.passed = [...(d.passed ?? []).filter((x) => x.id !== c.id), c].slice(-20); toast(`💬 ${nm(c)}님이 메시지를 읽었지만 답이 없어요`); }
    }
    d.cold = null; save(); render();
}
// ↩ the one you just passed comes back
function rewind() {
    const d = data(), c = d?.undo; if (!c) return;
    unLook(d, c);
    for (const k of c.tags) d.taste[k] = (d.taste[k] ?? 0) + 1;
    if (c.type) d.taste[c.type] = (d.taste[c.type] ?? 0) + 2;
    d.deck.unshift(c); d.undo = null; ui.dealt = true; d.passed = (d.passed ?? []).filter((x) => x.id !== c.id); save(); render();
}
// the card that was just swiped flies off: copied before the screen is redrawn, sent off after
function fly(yes) {
    const card = document.querySelector('#fate .ft-card'), box = $('fate'), none = () => {}; if (!card?.getBoundingClientRect || !box) return none;
    const r = card.getBoundingClientRect(), b = box.getBoundingClientRect(); if (!r.width) return none;
    const g = card.cloneNode(true); g.classList.remove('more'); g.classList.add('ft-fly'); g.removeAttribute('data-act');
    Object.assign(g.style, { left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px`, transition: 'none', transform: card.style.transform });
    return () => {
        $('fate')?.appendChild(g); void g.offsetWidth; g.style.transition = '';
        requestAnimationFrame(() => { g.style.transform = `translateX(${yes ? '' : '-'}140%) rotate(${yes ? '' : '-'}22deg)`; g.style.opacity = '0'; });
        setTimeout(() => g.remove(), 450);
    };
}

// ---------- 📋 the full sheet: made for one man, after a few turns, so it fits what he has already said ----------
const isFull = (p) => !!(p.full || p.vitals);
async function detail(id) {
    const d = data(), p = d?.people?.[id]; if (!p || isFull(p) || busy(`f:${id}`)) return;
    delete p.fulling; const fjob = begin(`f:${id}`); if (ui.prof && ui.who === id) render();
    const cid = here();
    try {
        const src = p.botFile ? ((await readCard(fileUrl(p.botFile)))?.text ?? '') : '';
        const res = await ask('You write the full profile sheet of one man on a dating app inside a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

He already exists. Everything below stays true; build on it and on what he has said so far.
${manText(p, d)}
${p.ref ? `\n[Reference the user linked for him — keep his sheet consistent with it]\n${p.ref}\n[/Reference]\n` : ''}${src ? `\n[Source character sheet — this is who he is. The sheet you write is a faithful condensation of it: his looks, nature, voice, history and wounds stay his. Change only what cannot exist in this story's world, and nothing about {{user}} in it applies here: he has only just met ${myName()} on Fling.]\n${src.slice(0, 40000)}\n[/Source character sheet]\n` : ''}
Thread so far (oldest first):
${thread(p.msgs, p.name, 20) || '(nothing yet)'}

Write the rest of his sheet: specific, lived-in details that belong to this world. Vitals, prompts, ideal, likes, dislikes and the secret texts in ${outLang()}; the sheet block in English.
JSON: ${p.botFile ? `{"job":"his job in a few words, in ${outLang()}","bio":"the line he would write on his own Fling profile, one or two sentences in his voice, in ${outLang()}","wish":"what he is on Fling for, one of: ${WISH.map((w) => `${w[0]} (${w[2]})`).join(', ')}","on":[2 or 3 kinds of people he is drawn to, from: ${keys(TRAITS).join(', ')} — as his source sheet suggests],"off":[1 or 2 that put him off, from the same list],${detailJson.slice(1)}` : detailJson}${cats(d).some((k) => !p.cx?.[k.id]) ? `\nAlso add${catJson(d).slice(1)} — keep any he already has: ${catLine(p, d) || 'none yet'}.` : ''}`, noteFor('talk', p));
        still(cid); stillHim(d, p); const o = jsonOf(res); if (!o) throw new Error('empty');
        const n = norm({ name: p.name, ...o }, 0), got = { private: (Array.isArray(o.private) ? o.private : []).map((x) => String(x).toLowerCase().trim()).filter((x) => ['vitals', 'prompts', 'likes', 'ideal'].includes(x)).slice(0, 2), vitals: n.vitals, prompts: n.prompts, poll: n.poll, friend: n.friend, ideal: n.ideal, likes: n.likes, dislikes: n.dislikes, info: n.info, exes: n.exes, ...(p.botFile && n.job && !p.ed?.includes('job') ? { job: n.job } : {}), ...(p.botFile && n.bio && !p.ed?.includes('bio') ? { bio: n.bio } : {}) };
        if (p.botFile && n.wish) p.wish = n.wish;
        if (p.botFile && n.on.length) { p.on = n.on; p.off = n.off; p.tasted = true; }
        const own = pack.bots.find((b) => b.file === p.botFile)?.own ?? {};
        if (p.botFile && p.v) for (const k of ['job', 'bio', 'likes', 'dislikes']) if (got[k] && !own[k]) delete p.v[k];
        // a donated man's orientation comes only from 봇 목록.txt, never guessed from his card
        p.cx = { ...n.cx, ...(p.cx ?? {}) };
        p.desires = n.desires;
        if (shared(p, d).length && !p.sharedTold) { p.sharedTold = true; p.like = clamp(p.like + 3, 0, intoMe(p, d) ? 100 : Math.min(40, evAt() - 1)); p.msgs.push({ sys: true, t: `🤫 서로 통하는 게 있어요 · ${sharedKo(p, d)} · ♥ +3` }); }
        await showCards([got]);
        Object.assign(p, { ...got, v: { ...(p.v ?? {}), ...(got.v ?? {}) }, sheet: n.sheet, talking: d.royal === id ? 0 : n.talking, full: true });
    } catch (e) { /* tried again on the next turn */ }
    done(`f:${id}`, fjob); if (here() !== cid) return; save(); setStory(); if (ui.open && ui.view === 'talk' && ui.who === id) render();
}

// ---------- 👀 seeing photos: a real photo that goes up is looked at once through SillyTavern's image captioning, so the AI knows what it really shows ----------
const SEE_ASK = 'This photo is being shared on a dating app. In two or three plain English sentences, say what it actually shows: the looks of each person in it (hair, face, build, skin), clothes, expression and pose, the place, the light and the mood, and any readable text that belongs to the scene. If it is a selfie or a mirror shot, say so. If it is drawn (anime, illustration, art), describe the person and the scene as if it were a photo, without mentioning the style. Leave out any watermark, signature, logo or stamp on the picture. Describe only what is visible: no names, no guesses about who it is, no opinions.';
const seeOn = () => cfg().see !== false;
const seeing = new Map();
// SillyTavern's captioning needs a multimodal API picked in its Image Captioning settings; without one Fling does not even try
const seeReady = () => { const c = ctx().extensionSettings?.caption; return !!(c && (c.multimodal_api || c.source === 'multimodal')) || !!mainVision(); };
// 👀 the chat's own connection as a captioner: when Image Captioning is left on a key nobody set (OpenAI by default), Fling asks the API the chat already uses
const VISION_API = { custom: 'custom', openrouter: 'openrouter', makersuite: 'google', vertexai: 'vertexai', claude: 'anthropic', openai: 'openai', mistralai: 'mistral', groq: 'groq', xai: 'xai', cohere: 'cohere' };
const mainVision = () => { const c = ctx(), cc = c.chatCompletionSettings ?? {}, src = cc.chat_completion_source, api = VISION_API[src]; if (c.mainApi !== 'openai' || !api) return null; const model = cc[`${src === 'makersuite' ? 'google' : src}_model`] || cc.custom_model || ''; return model ? { api, model } : null; };
// one caption, first as Image Captioning is set, then (if that fails) through the chat's own connection; the settings are put back as they were and never saved
async function caption(getCap, b64) {
    const cap = ctx().extensionSettings?.caption ?? {};
    const set = cap.source === 'multimodal' || cap.multimodal_api;
    let err = null;
    if (set) { try { const t = String(await getCap(b64, SEE_ASK) ?? '').trim(); if (t) return t; } catch (e) { err = e; } }
    const mv = mainVision(); if (!mv || (cap.multimodal_api === mv.api && cap.multimodal_model === mv.model && cap.source === 'multimodal')) { if (err) throw err; return ''; }
    const keep = { source: cap.source, multimodal_api: cap.multimodal_api, multimodal_model: cap.multimodal_model };
    try { Object.assign(cap, { source: 'multimodal', multimodal_api: mv.api, multimodal_model: mv.model }); return String(await getCap(b64, SEE_ASK) ?? '').trim(); }
    finally { for (const [k, v] of Object.entries(keep)) { if (v === undefined) delete cap[k]; else cap[k] = v; } }
}
// a failure is explained once per session, not on every photo; after that the photo simply goes with its words
let seeWarned = false;
function seeFail(why) { if (seeWarned) return; seeWarned = true; toast(`👀 사진 인식이 안 돼서 사진은 적은 글로만 전해져요${why ? ` (${why})` : ''}. 실리태번 확장 설정 「이미지 캡션」에서 멀티모달 연결을 확인해 주세요`); }
const refused = (t) => /^\s*(i('| a)m sorry|i can('|no)t|i'm unable|i am unable|sorry,|unable to|as an ai)/i.test(String(t ?? ''));
function see(url) {
    if (!seeOn() || !url) return Promise.resolve('');
    if (!seeReady()) { seeFail('연결된 멀티모달 없음'); return Promise.resolve(''); }
    if (!seeing.has(url)) seeing.set(url, (async () => {
        try {
            const [{ getMultimodalCaption }, blob] = await Promise.all([import('/scripts/extensions/shared.js'), fetch(url).then((r) => { if (!r.ok) throw new Error(`사진을 못 불러옴 ${r.status}`); return r.blob(); })]);
            const b64 = await smallPic(blob, 1024, 0.85, 'image/jpeg').catch(() => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = no; f.readAsDataURL(blob); }));
            const got = await caption(getMultimodalCaption, b64);
            // a refusal ("I'm sorry, I can't…") is not a look at the photo
            if (!got || refused(got)) { seeing.delete(url); seeFail(got ? '모델이 이 사진 설명을 거절함' : '빈 답'); return ''; }
            return cut(got, 700);
        } catch (e) { console.warn('[Fling] see', e); seeing.delete(url); seeFail(cut(e?.message ?? e, 60)); return ''; }
    })());
    return seeing.get(url);
}
// waits for the look, saying so when it takes a moment
async function seeNow(url) { if (!seeOn() || !seeReady()) return see(url); let got = false; const p = see(url).then((x) => { got = true; return x; }); await new Promise((r) => setTimeout(r, 300)); if (!got) toast('사진을 보는 중이에요'); return p; }
// what the AI reads for a real photo: what it shows, then the words that came with it
const photoEn = (seen, cap) => [seen, cap ? `caption: "${cap}"` : ''].filter(Boolean).join(' — ');

// ---------- 🖼 AutoPic: with it installed and the option on, a photo a man sends is drawn for real; the caption stays with it ----------
const apDir = () => { for (const x of document.querySelectorAll('script[src*="/third-party/"]')) { const m = /^(.*\/third-party\/[^/]*autopic[^/]*)\/index\.js/i.exec(new URL(x.getAttribute('src') ?? '', location.href).pathname); if (m) return m[1]; } return ''; };
const apSet = () => ctx().extensionSettings?.AutoPic ?? null;
const apHas = () => !!apSet() && !!apDir();
const apOn = () => !!cfg().autopic && apHas();
// what the AI is asked for with a photo: image tags, the scene and the man apart, as AutoPic takes them
const ART_RULE = '"art" is what an image model draws that picture from, so fill it whenever there is a photo: English Danbooru-style tags, comma-separated, no sentences. "scene" = the count tag first ("1boy, solo", or "no humans" when nobody is in the shot), then framing, place, light and what is in view. "him" = the man in the shot: his looks written out in full every time (hair, eyes, build, skin, anything distinctive — the same in every photo of the same man), what he wears, pose, expression; "" when no man is in it.';
const ART_JSON = '{"scene":"","him":""}';
const tagText = (x) => String(x ?? '').replace(/[<>{}|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700);
const artOf = (o) => { const scene = tagText(o?.scene), him = tagText(o?.him); return scene || him ? { scene, him } : null; };
async function apDraw(art) {
    const c = ctx(), nai = apSet()?.naiParams ?? {}, scene = art.scene || (art.him ? '1boy, solo' : ''), him = art.him;
    // AutoPic's own NovelAI mode: its model, style and quality settings, without the story character's reference picture
    if (nai.generationMode && nai.generationMode !== 'legacy') {
        const [mod, utils] = await Promise.all([import(`${apDir()}/nai-direct.mjs`), import('/scripts/utils.js')]), mode = nai.generationMode;
        const own = { ...nai, refEnabled: false, directSettings: { ...nai.directSettings, [mode]: { ...nai.directSettings?.[mode], useImportedCharacters: false } } };
        return mod.generateDirect({ nai: own, prompt: scene, payload: { prompt: scene, negative_prompt: '', characterPrompts: him ? [{ name: '', prompt: him, uc: '', enabled: true }] : [] }, library: [], context: c, getHeaders: c.getRequestHeaders, saveImage: utils.saveBase64AsFile, letterbox: async (x) => x });
    }
    // otherwise SillyTavern's own image command, which AutoPic rides on; quiet, so nothing is posted to the story
    const sd = c.SlashCommandParser?.commands?.sd; if (!sd) throw new Error('실리태번 이미지 생성 확장이 꺼져 있어요');
    // when AutoPic would add the story character to the picture, the man goes in AutoPic's own block so that he is drawn instead
    const lib = (apSet()?.characterPrompts?.[c.characters?.[c.characterId]?.avatar] ?? []).some((x) => x?.enabled !== false && String(x?.prompt ?? '').trim());
    const block = him && lib && nai.useServerPlugin && c.extensionSettings?.sd?.source === 'novel';
    const url = await sd.callback({ quiet: 'true' }, block ? `<autopic><scene>${scene}</scene><apchar>${him}</apchar></autopic>` : [scene, him].filter(Boolean).join(', '));
    if (!url) throw new Error('그림이 안 나왔어요'); return url;
}
// one picture at a time; a picture that failed stays as its caption and is drawn again when tapped
const apBusy = new Set(); let apLine = Promise.resolve();
function apGo(m) {
    if (!m?.art || apBusy.has(m.aid)) return; apBusy.add(m.aid); const cid = here();
    apLine = apLine.then(async () => {
        try { const url = await apDraw(m.art); if (url) { m.img = url; delete m.art; if (here() === cid) save(); } } catch (e) { console.warn('[Fling] AutoPic', e); toast(`사진을 못 그렸어요: ${cut(e?.message ?? e, 70)}`); }
        apBusy.delete(m.aid); if (here() === cid) render();
    });
}
// a photo message that came with tags: kept on the message, and drawn right away
function snap(m, o) { const art = apOn() ? artOf(o) : null; if (!art || m.img) return m; m.art = art; m.aid = Math.random().toString(36).slice(2, 10); apGo(m); return m; }
const apFind = (d, aid) => [...Object.values(d.people ?? {}), ...Object.values(d.notes ?? {}), d.surf].flatMap((x) => x?.msgs ?? []).find((m) => m.aid === aid) ?? (d.board ?? []).find((x) => x.aid === aid);
// a photo I describe, drawn for me: the words go out at once and the picture follows
const myDraw = (o, en) => { if (!apHas() || !en) return o; o.art = { scene: tagText(en), him: '' }; o.aid = Math.random().toString(36).slice(2, 10); return o; };

// ---------- 💬 texting ----------
const rxEn = (m, me, him) => (!m.me && m.react ? ` [${me} ♥-reacted to this]` : m.me && m.heart ? ` [${him} ♥-reacted to this]` : '');
const thread = (msgs, him, n) => msgs.filter((m) => !m.sys).slice(-n).map((m) => `${m.me ? myName() : him}: ${m.t}${rxEn(m, myName(), him)}`).join('\n');
// 🎨 interests both of us list: shown on his profile, and he sees them too
const sharedHob = (p, d) => (hid(d, 'hobby') ? [] : (p.hobbies ?? []).filter((k) => (d.me.hobbies ?? []).includes(k)));
const hobEn = (ks) => (ks ?? []).map((k) => HOBBY.find((x) => x[0] === k)?.[2]).filter(Boolean);
function manText(p, d) {
    const u = myName();
    return `Setting: ${String(worldOr(d)).replace(/\.\s*$/, '')}. Fling there: ${(sameMode(d) && d.app?.what) || 'a dating app'}.
You: ${p.name}${p.age ? `, ${p.age}` : ''}${p.job ? `, ${p.job}` : ''}${p.wealth ? `, means: ${p.wealth}` : ''}; your ${tierEn(Number(p.rating) || handleScore(p.name))}. ${p.core}${p.wants || p.wish ? ` On Fling for: ${[wishOf(p.wish)?.[2], p.wants].filter(Boolean).join('; ')}.` : ''}${sheetText(p)}${orientText(p, d)}${posText(p, d)}${catLine(p, d) ? `\nAlso on your profile: ${catLine(p, d)}.` : ''}${crossOn() && p.crossed ? `\nYou and ${u} have crossed paths before without talking: ${p.crossed}.` : ''}${p.viewed ? `\nYou had looked at ${u}'s profile before you two matched, and Fling showed ${u} that you did.` : ''}${shared(p, d).length ? `\nFling told you both that your secret desires fit: ${shared(p, d).map((k) => (FITS[k] ? `you want ${desEn(k)}, ${u} wants ${desEn(FITS[k])}` : `both of you want ${desEn(k)}`)).join('; ')}. Neither of you sees the other's other secret choices.` : ''}${p.night ? '\nThis chat is set to Tonight Only: Fling deletes it by morning, and you both know it. No tomorrow and no strings, so there is no point holding back.' : ''}${p.cold ? `\nYou never liked ${u} back on Fling; ${u} paid to reach you anyway. You owe them nothing and start out a little reserved.` : ''}${p.memo ? `\nWhat you remember of the two of you from before this stretch of the thread: ${p.memo}` : ''}
Your profile line: ${p.bio}${p.km != null ? `\nFling shows ${u} that you are ${p.km} km away.` : ''}${(() => { const l = String(p.prompts ?? '').split('\n'), qa = []; for (let k = 0; k + 1 < l.length; k += 2) qa.push(`${l[k]} — ${l[k + 1]}`); return qa.length && !(p.private ?? []).includes('prompts') ? `\nYour answers on your profile, which ${u} can read: ${qa.join(' / ')}` : ''; })()}${p.poll ? (() => { const l = String(p.poll).split('\n').filter(Boolean); return l.length > 1 ? `\nThe poll on your profile: ${l[0]} (${l.slice(1).join(' / ')})` : ''; })() : ''}${p.friend ? `\nWhat a friend wrote about you on your profile: ${cut(String(p.friend), 300)}` : ''}${(p.private ?? []).length ? `\nYou keep these off your public profile on purpose: ${p.private.map((k) => ({ vitals: 'your personal details', prompts: 'your profile answers', likes: 'what you like and dislike', ideal: 'what you want in a partner' })[k]).join(', ')}. You may tell ${myName()} in your own time, once you trust them.` : ''}
Your traits: ${list(p.tags)}${p.type ? `; type: ${p.type}` : ''}.${hobEn(p.hobbies).length ? ` Interests on your profile: ${hobEn(p.hobbies).join(', ')}${hobEn(sharedHob(p, d)).length ? `; Fling shows that ${u} lists ${hobEn(sharedHob(p, d)).join(', ')} too` : ''}.` : ''} You are drawn to: ${list(p.on)}. You are put off by: ${list(p.off)}.
${p.openSaid ? `On Fling's board you once wrote openly, under your own profile: "${p.openSaid}". ${u} opened your profile from there.\n` : ''}${p.mid ? `On Fling's anonymous board you post as "${p.mid}"; you wrote there: "${p.midT}". ${u} found your real profile ${p.midVia === 'note' ? 'when you showed it in blind notes' : "through Fling's Midnight Card"}, so they ${p.midVia === 'note' ? 'know' : 'may know'} that was you.\n` : p.alt ? `On Fling's anonymous board you sometimes post as "${p.alt.h}", and nobody knows it is you; you wrote there: "${p.alt.t}". You may let it slip or own up to it when it fits.\n` : ''}${p.blind ? `You first talked to ${u} anonymously (${p.blind === 'surf' ? 'on Surf' : 'in blind notes on the board'})${p.msgs.filter((m) => !m.sys).length - (p.blindN ?? 0) < 6 ? '; you both just agreed to reveal profiles, so you see their name and profile for the first time' : ' and later agreed to reveal profiles'}.\n` : ''}${u}'s profile: ${meLine(d)}.${relMan(p, d)} Tiers, exactly: yours is ${tierWord(Number(p.rating) || handleScore(p.name))}, ${u}'s is ${d.judge ? tierWord(d.judge.score) : 'none yet'}; never swap them. That and this thread are all you know about ${u}${p.status === 'story' ? '' : '; you have never met'}.${p.status === 'story' ? storySeen(p) : ''}
${rankFor(d, p) ? `You are #${rankFor(d, p)} on Fling's popularity ranking this week: used to attention and more likes than you can answer, so you are choosy, and that you and ${u} (${d.judge ? tierWord(d.judge.score) : 'no tier yet'}) matched is something you notice and may tease about. ` : ''}${d.royal === p.id ? `You and ${u} are in a Royal Match: exclusive, neither of you texts anyone else on Fling.` : others(p, d) ? `You are texting ${others(p, d)} other${others(p, d) === 1 ? '' : 's'} on Fling as well${others(p, d) < (p.talking ?? 0) ? ` (fewer than before: ${u} has been taking up more of your attention)` : ''}; ${u} may be too.` : `You have stopped texting anyone else on Fling: ${u} has all your attention now, though nothing exclusive has been said; ${u} may still be texting others.`}
${p.my != null ? `How into you ${u} is right now: ${p.my}/100${p.myD ? ` — ${p.myD > 0 ? `up ${p.myD}` : `down ${-p.myD}`} since your last text: something just ${p.myD > 0 ? 'warmed' : 'cooled'} on their side, and it shows in how they text now` : ''}. You never see this number; you only pick it up from how they text, the way people do.\n` : ''}How much you like ${u} so far: ${p.like}/100 (0 = ${cfg().leave ? 'about to leave' : 'cold and barely bothering, though you stay'}, ${evAt()} = you want to meet in person, 100 = smitten).`;
}
// a man who is in the story reads its latest turns, so his texts follow what really happened when they met
function storySeen(p) {
    const n = clamp(Number(cfg().chatN) || 0, 0, 8), mine = (i) => Array.isArray(p.hid) && i >= p.hid[0] && i <= p.hid[1];
    const last = n ? (ctx().chat ?? []).filter((m, i) => !m.is_system || mine(i)).slice(-n).map((m) => `${m.name}: ${cut(m.mes, 400)}`) : [];
    return last.length ? `\nWhat has been happening around ${ctx().name1} lately (the story, latest last). You know only the parts you were present for or were told about; if you appear in it, that is what happened between you two in person, and your texts follow from it:\n${veil(last.join('\n'))}` : '';
}
// how many of my texts sit after his last one
const myRun = (p) => { const ms = p.msgs.filter((m) => !m.sys); let n = 0; for (let i = ms.length - 1; i >= 0 && ms[i].me; i--) n++; return n; };
async function reply(id, nudge = false, wantMission = false) {
    const d = data(), p = d?.people?.[id]; if (!p || p.status === 'gone' || busy(id)) return;
    const u = myName();
    const claim = !nudge && p.mission?.claimed ? p.mission : null, asked = nudge ? null : p.msgs.findLast((m) => m.me && m.kind === 'date' && !m.st);
    const job = begin(id), cid = here(); render();
    try {
        if (p.botFile && !isFull(p) && !p.quick) detail(id);   // no short card yet: his long sheet is written alongside, so the first answer does not wait for it
        // ⏱ on Fling's own clock he does not answer the second a text lands: a few minutes, longer when he is lukewarm; deep in the night he may be asleep and answer in the morning
        const clock0 = d.clock; let slept = false;
        if (!nudge && !wantMission && cfg().clock !== 'real') { stamp(d); const h = new Date(now(d)).getHours(); if (h >= 2 && h < 7 && Math.random() < (p.like >= 70 ? .25 : .6)) { const x = new Date(now(d)); x.setHours(7, 20 + Math.round(rnd(0, 110)), 0, 0); d.clock = Math.max(now(d), x.getTime()); slept = true; } else tick(d, ...(p.like >= 60 ? [.3, 2] : p.like >= 30 ? [1, 8] : [2, 20])); }
        const res = await ask(`You are ${p.name}, a man texting with ${u} on Fling. Stay him. Answer with JSON only, no other text.`, `${manText(p, d)}

${promptOf()}
${[koVoice(p), moodText(), stageLine(p, d), PLAY[cfg().play]?.[2] ?? '', p.hardWon ? `You do not match with many people — plenty try — yet ${u} got through to you, and that intrigues you.` : '', pushLine(p, d)].filter(Boolean).join('\n')}
Rubies are Fling's currency; people send them as gifts and put them up as rewards for missions.${p.mission && !claim ? `\nMission you have put up for ${u}, still open: "${p.mission.t}" (${p.mission.r} rubies).` : ''}
Things sent besides words show in the thread in square brackets, like [sent a photo: ...]. Treat them as the real thing you just received.${(() => { const ps = keptPosts(d).slice(0, 6); return ps.length ? `\nPosts on Fling's board that everyone has been talking about — you read them too: ${ps.map((x) => `${x.mine && x.pub ? `(posted openly by ${u}) ` : x.man === p.name ? '(your own post, under your name) ' : x.pub && x.man ? `(posted openly by ${x.man}) ` : '(anonymous) '}"${cut(x.t, 140)}"${x.img ? ` [with a photo: ${cut(x.lookEn || x.look, 120)}]` : ''}`).join(' / ')}. Anonymous posts: nobody knows who wrote them, though you may have a guess. Bring one up only if it comes naturally.` : ''; })()}

Thread (oldest first):
${thread(p.msgs, p.name, 30) || '(nothing yet)'}

${wantMission ? `${u} tapped "give me a mission": put one up now and text a line with it.` : !nudge && quiet(p) ? `${u} has gone quiet on you (see the last line). You want them, so you do not let it slide: a double text, asking if you said something wrong, getting anxious, sulky, jealous or annoyed, a ruby or a photo to pull them back — whatever fits who you are.` : nudge && p.afterDate ? `You and ${u} met in person${p.date ? ` (${p.date.when} @ ${p.date.where})` : ''}. Text ${u} first about it, in your own way, as it went for you.` : nudge ? `Some time has passed and ${u} has not written. Text ${u} first: something from your own day, or pick up a loose thread.` : `Reply to ${u}'s latest ${myRun(p) > 1 ? `${myRun(p)} texts (sent in a row since your last one) as a whole, the way people answer a burst of texts` : 'message'}.${waitNote(p, u)}${slept ? ' It came in while you were asleep; you are only answering now, in the morning.' : ''}`} Write ${moodLine('len')} in ${outLang()}.
${nudge ? 'Set like to 0.' : quiet(p) ? `Then judge how their silence moved your interest, an integer from -8 to ${capOf(p)} (usually 0 to -3).` : `Then judge only ${u}'s latest ${myRun(p) > 1 ? 'texts since your last one, taken together' : 'message'}: how it moved your interest, an integer from -8 to ${capOf(p)}. ${moodLine('hard')} Rude, creepy or careless lines lose points; warm, fun or flirty ones earn; what you are drawn to earns more, what puts you off costs. Wanting you, and saying so, is never a fault. A gift alone earns little.`}
gift = rubies you send ${u} to win them over: 0 most turns, but you send some now and then as a sweetener (2 to 5), more when you are keen or delighted (up to 10).
mission = a dare or favour you put up for ${u} with a ruby reward (3 to 30), ${p.mission && !claim ? 'null while yours is still open' : wantMission ? 'required this time' : 'fairly often, as part of courting them; otherwise null'}: something ${u} can do in this chat or in their day that you would pay to see or get — flirty, cheeky, bold, shameless if that is who you are, and in your own voice.
send = something you attach to this reply, or null: a photo or video of yours (say what it shows), a location (the place)${canDate(p) ? ', a date — a proposal to meet, written as "when @ where" —' : ''} or an album photo: a private photo from your locked album meant only for ${u}, only when you like them 60 or more and trust them (say what it shows). ${canDate(p) ? '' : `You do not propose meeting in person yet, in "send" or in your texts: you two have not talked enough, and you would rather know ${u} better first. If ${u} pushes to meet, you are flattered but say it is a little soon. `}How often you send anything, and what, follows who you are — your traits, type and the way you text decide it, not a wish to keep ${u} entertained. An outgoing, playful, affectionate or show-off man sends photos of himself easily. A blunt, stoic, shy, proud, serious or private man almost never sends a photo of himself unasked: at most a plain shot of what is in front of him (his desk, the road, his food, the sky), a location, or one stiff picture when ${u} asks and he already likes them a lot. When it would not be like you, "send" is null, and that is the usual answer for such a man.${(p.pics ?? []).length ? ` You have ${p.pics.length + 1} real photos of yourself: when you send a photo or album photo of yourself, set "pic" to one of 1-${p.pics.length + 1} so the real picture goes with it (describe it loosely: your face, your look); for any other photo, "pic":null.` : ''}${apOn() ? ` ${ART_RULE} Here the man is you.${(p.pics ?? []).length ? ' With "pic" set to a number, "art" is null.' : ''}` : ''}${asked ? `\n${u} has proposed to meet: ${asked.when} @ ${asked.where}. Answer it in your texts and set "date" to "accept" or "decline". You accept only if you like ${u} enough and it suits you${canDate(p) ? '' : `; right now it is too soon for you (you like them ${p.like}/100), so you decline kindly and keep texting`}.` : ''}${claim ? `\n${u} says your mission "${claim.t}" is done. Read the thread: was it really done, here or as they describe? Set "mission_ok" to true or false. If they are claiming the reward without doing it, you notice, and you think less of them.` : ''}
${nudge && p.afterDate ? `rate_me = how ${u} was as a date, the way people leave reviews for each other on Fling: {"stars":1-5,"text":"one honest line in ${outLang()}, as other members would read it"}.\n` : ''}heart = true to ♥-react to ${u}'s latest text, the way people tap a heart on a text they really like; not every time.
block = true only if ${u} has truly crossed your line and you are done for good: ${({ fun: 'real harassment, threats or cruelty', serious: 'after you have pushed back once and they keep being rude, creepy, begging or pushy', normal: 'after you have clearly told them to stop and they keep being rude, creepy, begging or pushy' })[cfg().play] ?? 'after you have clearly told them to stop and they keep being rude, creepy, begging or pushy'}. Before that, show it: shorter, colder answers, leaving them on read, then saying plainly it is too much. Wanting you, flirting or being frank is never a reason; ${cfg().block === false ? 'blocking is off on this app, so never block: at most say it plainly' : 'otherwise false'}.
JSON: {"say":["one chat bubble each"],"heart":false,"like":0,"block":false,"gift":0,${nudge && p.afterDate ? '"rate_me":{"stars":0,"text":""},' : ''}"mission":null or {"text":"in ${outLang()}","ruby":0},"send":null or {"kind":"photo|video|location|${canDate(p) ? 'date|' : ''}album","text":"in ${outLang()}"${(p.pics ?? []).length ? ',"pic":null' : ''}${apOn() ? `,"art":null or ${ART_JSON}` : ''}}${asked ? (canDate(p) ? ',"date":"accept|decline"' : ',"date":"decline (it is too soon for you to meet: say so kindly in your texts, without shutting the door)"') : ''}${claim ? ',"mission_ok":true' : ''}}`, noteFor('talk', p));
        still(cid); stillHim(d, p);
        const o = jsonOf(res), say = (Array.isArray(o?.say) ? o.say : o?.say ? [o.say] : o ? [] : sayOf(res).length ? sayOf(res) : looksJson(res) ? [] : [String(res ?? '')]).map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 12);
        if (!say.length) throw new Error(o || !looksJson(res) ? '빈 답장' : '답이 중간에 잘렸어요');
        const open = ui.open && ui.view === 'talk' && ui.who === id;
        if (!nudge) delete p.sawMe;
        // what this answer changes, kept so that ↻ can take it back and ask again
        const before = p.msgs.length, rub = d.rubies, back = asked ? before - p.msgs.indexOf(asked) : null, ast = asked?.st ?? null;
        const was = JSON.parse(JSON.stringify({ blocked: !!p.blocked, like: p.like, last: p.last ?? 0, mission: p.mission ?? null, status: p.status, asked: !!p.asked, ask: !!p.ask, date: p.date ?? null, unread: p.unread ?? 0, royal: d.royal, myD: p.myD ?? 0, afterDate: !!p.afterDate, rated: p.rated ?? null, focusTold: !!p.focusTold, sharedTold: !!p.sharedTold }));
        tick(d, .5, 3); stamp(d);
        p.msgs.push(...await Promise.all(say.map((t) => seen(t.slice(0, 6000)))));
        p.seenAt = now(d);
        p.at = Date.now();
        if (!open) { p.unread = (p.unread ?? 0) + say.length; if (!p.mute) toast(`💘 ${nm(p)}: ${cut(preview(p.msgs.filter((m) => !m.sys).at(-1)), 40)}`, () => goRoom(id)); }
        const k = String(o?.send?.kind ?? ''), st = String(o?.send?.text ?? '').trim().slice(0, 2000);
        if (KIND[k] && k !== 'char' && st && (k !== 'date' || canDate(p))) { const v = await tr(st), [when, where] = st.split('@').map((x) => x.trim()); const pn = Math.round(Number(o.send.pic)), real = (k === 'photo' || k === 'album') && pn >= 1 ? photos(p)[pn - 1] : ''; const sent = { kind: k, t: aiText(k, st), v: k === 'date' ? (v || st).replace(/\s*@\s*/, ' · ') : v || st, ...(real ? { img: real } : {}), ...(k === 'date' ? { st: 'ask', when, where: where || '' } : {}) }; p.msgs.push(k === 'photo' || k === 'video' || k === 'album' ? snap(sent, o.send.art) : sent); }
        // no clear answer leaves the proposal open for the next turn
        const ans0 = String(o?.date ?? '').toLowerCase().trim(), early = asked && !canDate(p), ans = early ? 'decline' : ans0;   // too soon: a date I propose waits until he likes me enough
        if (asked && (ans === 'accept' || ans === 'decline')) { const yes = ans === 'accept'; asked.st = yes ? 'ok' : 'no'; if (yes) { p.date = { when: asked.when, where: asked.where, plan: '' }; p.msgs.push({ sys: true, t: `📅 약속이 잡혔어요 · ${asked.v}` }); if (p.status === 'match') p.ask = true; } }
        let hearted = false; if (o?.heart === true && !nudge) { const mm = p.msgs.findLast((x) => x.me && !x.sys && x.kind !== 'skip'); if (mm && !mm.heart) { mm.heart = true; hearted = true; } }
        const gift = clamp(Math.round(Number(o?.gift)) || 0, 0, 10);
        if (gift) { d.rubies += gift; p.msgs.push({ sys: true, t: `◆ ${nm(p)}님이 루비 ${gift}개를 선물했어요` }); }
        let fine = 0;
        const ok = o?.mission_ok === true || String(o?.mission_ok).toLowerCase() === 'true', bad = o?.mission_ok === false || String(o?.mission_ok).toLowerCase() === 'false';
        if (claim && (ok || bad)) { if (ok) { d.rubies += claim.r; p.msgs.push({ sys: true, t: `🎯 미션 인정 · ◆ +${claim.r}` }); } else { fine = 6; p.msgs.push({ sys: true, t: `🎯 안 한 걸 들켰어요 · ♥ -${fine}` }); } p.mission = null; ui.mOpen = false; }
        if (o?.mission?.text && !p.mission) { const mt = String(o.mission.text).slice(0, 2000); p.mission = { ...(await seen(mt)), r: clamp(Math.round(Number(o.mission.ruby)) || 5, 3, 30) }; }
        if (!nudge) {
            const dl = clamp(Math.round(Number(o?.like)) || 0, -8, Math.max(1, capOf(p) - (p.hardWon ? 1 : 0))) - fine, l0 = p.like; p.like = clamp(p.like + dl, 0, intoMe(p, d) ? 100 : Math.min(40, evAt() - 1)); p.last = dl;
            if (p.like !== l0 && p.msgs[before]) p.msgs[before].dl = p.like - l0;
            if (o?.block === true && cfg().block !== false && !nudge) { p.was = p.status; p.status = 'gone'; p.blocked = true; d.blocks = [...(d.blocks ?? []).filter((x) => x.id !== id), { id, name: p.name, ...(p.botFile ? { botFile: p.botFile } : {}) }]; if (d.royal === id) d.royal = ''; d.pins = (d.pins ?? []).filter((x) => x.id !== id); p.msgs.push({ sys: true, blk: true, t: `🚫 ${nm(p)}님이 나를 차단했어요` }); toast(`🚫 ${nm(p)}님이 나를 차단했어요`); }
            else if (p.like <= 0 && cfg().leave) { p.was = p.status; p.status = 'gone'; if (d.royal === id) d.royal = ''; p.msgs.push({ sys: true, t: `${nm(p)}님이 대화방을 나갔어요` }); }
            else if (p.like >= evAt() && p.status === 'match' && !p.asked) { p.asked = true; p.ask = true; }
            if (onlyMe(p, d) && d.royal !== id && !p.focusTold) { p.focusTold = true; p.msgs.push({ sys: true, t: `🎯 ${nm(p)}님이 다른 사람과의 연락을 정리했어요. 이제 나에게만 집중해요` }); }
            else if (!onlyMe(p, d)) delete p.focusTold;
        }
        // old texts fall off the front; the memory marker moves with them so that remembering goes on
        const added = p.msgs.length - before, cutN = Math.max(0, p.msgs.length - 200);
        if (cutN && p.memoAt) p.memoAt = Math.max(0, p.memoAt - p.msgs.slice(0, cutN).filter((m) => !m.sys).length);
        p.msgs = p.msgs.slice(-200);
        if (nudge && p.afterDate && o?.rate_me?.text) { const rt = String(o.rate_me.text).slice(0, 300); p.rated = { n: clamp(Math.round(Number(o.rate_me.stars)) || 3, 1, 5), ...(await seen(rt)), at: Date.now() }; toast(`⭐ ${nm(p)}님이 후기를 남겼어요`, () => goRoom(id)); }
        if (nudge) delete p.afterDate;
        delete p.myD;   // he has felt the change; the next one counts from here
        if (open) stagger(id, p.msgs.length - added, p.msgs);
        p.redo = { ...was, hearted, clock0, n: added, len: p.msgs.length, gain: d.rubies - rub, back, st: ast, nudge, wantMission };
    } catch (e) { oops('답장을 못 받았어요: ', e); }
    done(id, job); if (here() !== cid || d.people[id] !== p) return render();
    save(); setStory(); render(); badge();
    if (!nudge && p.status !== 'gone' && p.msgs.filter((m) => m.me).length >= 3) detail(id);
    if ((d.royal === id || p.status === 'story') && p.status !== 'gone') remember(id);
}
// ↻ his last answer is taken back (texts, hearts, rubies, verdicts) and asked for again
function reroll(id) {
    const d = data(), p = d?.people?.[id], r = p?.redo; if (!r || busy(id)) return;
    if (p.msgs.length !== r.len) { delete p.redo; save(); return render(); }
    p.msgs.splice(p.msgs.length - r.n, r.n);
    Object.assign(p, { like: r.like, last: r.last, mission: r.mission, status: r.status, asked: r.asked, ask: r.ask, unread: r.unread }); if (r.blocked) p.blocked = true; else if (p.blocked) unblock(d, p);
    if (r.date) p.date = r.date; else delete p.date;
    if (r.myD) p.myD = r.myD;
    for (const k of ['afterDate', 'focusTold', 'sharedTold']) if (r[k]) p[k] = true; else delete p[k];
    if (r.rated) p.rated = r.rated; else delete p.rated;
    if (r.back != null) { const m = p.msgs[p.msgs.length - r.back]; if (m) { if (r.st == null) delete m.st; else m.st = r.st; } }
    d.rubies = Math.max(0, d.rubies - (r.gain || 0)); if (r.royal === id && !d.royal) d.royal = id;
    if (r.hearted) { const mm = p.msgs.findLast((x) => x.me && !x.sys && x.kind !== 'skip'); if (mm) delete mm.heart; }
    if (r.clock0 != null && cfg().clock !== 'real') d.clock = r.clock0;
    delete p.redo; save(); reply(id, r.nudge, r.wantMission);
}
async function remember(id) {
    const d = data(), p = d?.people?.[id]; if (!p || busy(`r:${id}`)) return;
    const keep = p.status === 'story' ? 6 : 12, all = p.msgs.filter((m) => !m.sys), from = p.memoAt ?? 0, to = all.length - keep; if (to - from < (p.status === 'story' && !p.memo ? 4 : 12)) return;
    delete p.remembering; const cid = here(), rjob = begin(`r:${id}`);
    try {
        const res = await ask('You keep one man\'s memory of a relationship that is carried on by text. Plain text only.', `He is ${p.name}; the other person is ${myName()}.
What he remembers so far: ${p.memo || '(nothing yet)'}

What was said since (oldest first):
${all.slice(from, to).map((m) => `${m.me ? myName() : p.name}: ${m.t}`).join('\n')}

Rewrite his memory to include this, in English, under 250 words: what happened between them, what each revealed, promises and plans, pet names and running jokes, fights and how they ended, and how he feels about ${myName()} now. Facts only, as he would recall them.`);
        still(cid); stillHim(d, p); const t = String(res ?? '').trim(); if (t) { p.memo = t.slice(0, 3000); p.memoAt = to; }
    } catch (e) { /* tried again later */ }
    done(`r:${id}`, rjob); if (here() === cid) { save(); setStory(); }
}
// what I type goes to the AI in English when translation is on; the screen keeps my own words
// with the chat language set to English and translation off, what I type in Korean still goes out in English; my bubble keeps what I typed
const enChat = (t) => !trOn() && /english|영어/i.test(cfg().lang) && /[가-힣]/.test(t);
const myEn = async (t) => (trOn() ? await tr(t, 'en') : enChat(t) ? await toEn(t) : '');
async function mine(text) { const t = String(text).slice(0, 8000), en = await myEn(t); return en ? { me: true, t: en, v: t } : { me: true, t }; }
const locked = (d, id) => d.royal && d.royal !== id;
// 💬 a few bubbles in a row: he answers once I stop for a moment (typing keeps him waiting), and ↻ 답장 받기 asks him at once
const WAIT = { now: 0, short: 3500, long: 8000 }, held = {};
function holdReply(key, go) {
    clearTimeout(held[key]?.t); const ms = WAIT[cfg().wait] ?? WAIT.short, cid = here();
    if (!ms) { delete held[key]; return go(); }
    const h = { go, t: setTimeout(() => { if (held[key] !== h) return; delete held[key]; if (here() === cid) go(); else if (ui.open) render(); }, ms) }; held[key] = h;
}
const holdNow = (key) => { const h = held[key]; if (!h) return false; clearTimeout(h.t); delete held[key]; h.go(); return true; };
const holdBump = (key) => { const h = held[key]; if (h) holdReply(key, h.go); };
const holdKey = () => (ui.view === 'surf' ? blindJob('surf') : ui.view === 'note' ? blindJob(ui.note) : ui.view === 'talk' ? ui.who : '');
// my message goes out: plain words, or one of the things in the ＋ sheet
async function push(m) {
    const d = data(); if (!d) return;
    if (ui.view === 'surf' || ui.view === 'note') {
        const key = ui.view === 'surf' ? 'surf' : ui.note, b = blindOf(d, key); if (!b || b.gone) return;
        if (busy(blindJob(key)) || busy(`u:${key}`)) return toast('답을 기다리는 중이에요');
        tick(d, 1, 3); delete stag[blindJob(key)]; ui.jump = true; b.msgs.push(m); ui.attach = ''; ui.plus = false; save(); render(); return holdReply(blindJob(key), () => blindReply(key));
    }
    const p = d.people[ui.who]; if (!p || p.status === 'gone' || locked(d, p.id)) return;
    if (busy(p.id)) return toast('답장을 기다리는 중이에요');
    if (p.status === 'knock') p.status = 'match';
    tick(d, 1, 3); delete p.readAt;
    delete stag[p.id]; ui.jump = true; ui.readMark = null; p.msgs.push(m); p.at = Date.now(); ui.attach = ''; ui.plus = false; save(); render(); const id = p.id; holdReply(id, () => reply(id));
}
// the profile answer I quote, as the AI wrote it: the screen may be showing its translation
function quoteAi(p, q) {
    const pairs = (t) => { const l = String(t ?? '').split('\n'), out = []; for (let k = 0; k + 1 < l.length; k += 2) out.push(`${l[k]} — ${l[k + 1]}`); return out; };
    const polls = (t) => { const l = String(t ?? '').split('\n').filter(Boolean); return l.slice(1).map((o) => `${l[0]} — ${o}`); };
    for (const [key, f] of [['prompts', pairs], ['poll', polls]]) { const i = f(shc(p, key)).indexOf(q); if (i >= 0) return f(p?.[key])[i] ?? q; }
    // a first-message starter from his short card: his profile line, or an interest on it
    if (p?.bio && q === `${START_BIO} — ${shc(p, 'bio')}`) return `your profile line — ${p.bio}`;
    const h = HOBBY.find((x) => q === `${START_HOB} — ${x[1]}`); if (h) return `an interest you list on your profile — ${h[2]}`;
    return q;
}
// 💬 an empty room offers a way in: one or two things from his profile to answer, as dating apps suggest (no AI call)
const START_BIO = '한 줄 소개', START_HOB = '관심사';
function starters(p, d) {
    if ((p.private ?? []).includes('prompts')) return '';
    const out = [], pr = shc(p, 'prompts').split('\n');
    for (let k = 0; k + 1 < pr.length && out.length < 2; k += 2) if (pr[k] && pr[k + 1]) out.push([`${pr[k]} — ${pr[k + 1]}`, `💬 ${cut(pr[k], 22)}`]);
    if (!out.length && shc(p, 'bio')) out.push([`${START_BIO} — ${shc(p, 'bio')}`, `💬 「${cut(shc(p, 'bio'), 18)}」`]);
    const both = sharedHob(p, d)[0], hk = both ?? (p.hobbies ?? [])[0], hb = hk && HOBBY.find((x) => x[0] === hk);
    if (out.length < 2 && hb) out.push([`${START_HOB} — ${hb[1]}`, `🎨 ${both ? '둘 다 ' : ''}${hb[1]}`]);
    return out.length ? `<span class="ft-starts">${out.map(([q, l]) => `<button class="ft-chip" data-act="quote" data-k="${esc(q)}" data-tip="${esc(q)}">${esc(l)}</button>`).join('')}</span>` : '';
}
async function send(text) {
    const t = String(text ?? '').trim(), k = ui.attach, att = ['talk', 'note', 'surf'].includes(ui.view), img = att && k === 'photo' ? ui.attPic : '';
    if (!t && !img) return;
    if (att && (k === 'photo' || k === 'video' || k === 'location')) {
        if (busy('see')) return;
        let seen = '';
        if (img) { const sj = begin('see'); seen = await seeNow(img); done('see', sj); if (!seen && !t) seen = 'a photo (what it shows was not described)'; }
        const draw = k === 'photo' && !img && ui.attDraw && apHas(), en = t ? await myEn(t) || (img || draw ? await toEn(t) : '') : '';
        if (ui.attPic === img) ui.attPic = ''; ui.attDraw = false;
        const m = { me: true, kind: k, t: aiText(k, img ? photoEn(seen, en || t) : en || t), v: t.slice(0, 300), ...(img ? { img } : {}) };
        if (draw) { myDraw(m, en || t); await push(m); return apGo(m); }
        return push(m);
    }
    const m = await mine(t);
    if (ui.view === 'talk' && ui.quote) { m.v ??= m.t; m.t = `[about your profile answer "${quoteAi(data(false)?.people?.[ui.who], ui.quote)}"] ${m.t}`; m.q = ui.quote; ui.quote = ''; }
    return push(m);
}
function skip(k) { const d = data(), x = SKIP[k], p = d?.people?.[ui.who]; if (!x || !p || busy(p.id)) return; if (k === 'read') tick(d, 180, 420); else tick(d, 1440, 1440); return push({ me: true, kind: 'skip', t: x[1], v: x[0] }); }
async function sendDate(when, where) {
    const w = String(when ?? '').trim().slice(0, 60), h = String(where ?? '').trim().slice(0, 80); if (!w || !h) return toast('언제, 어디서를 적어 주세요');
    const [we, he] = trOn() ? await Promise.all([tr(w, 'en'), tr(h, 'en')]) : ['', ''];
    return push({ me: true, kind: 'date', t: aiText('date', `${we || w} @ ${he || h}`), v: `${w} · ${h}`, when: we || w, where: he || h });
}
// 📅 move a date that is set: the story waits for the new time and place, and he sees the change in the thread
async function dateFix(id, when, where) {
    const d = data(), p = d?.people?.[id]; if (!p?.date) return;
    const w = String(when ?? '').trim().slice(0, 60), h = String(where ?? '').trim().slice(0, 80); if (!w || !h) return toast('언제, 어디서를 적어 주세요');
    const [we, he] = trOn() ? await Promise.all([tr(w, 'en'), tr(h, 'en')]) : ['', ''];
    p.date = { ...p.date, when: we || w, where: he || h, whenKo: w, whereKo: h };
    p.msgs.push({ me: true, t: `(moved our date to: ${we || w} @ ${he || h})`, v: `📅 약속 변경 · ${w} · ${h}` });
    ui.dateFix = ''; save(); setStory(); render(); toast('📅 약속을 바꿨어요');
}
function sendChar(i) {
    const c = ctx(), ch = c.characters?.[Number(i)]; if (!ch) return;
    return push({ me: true, kind: 'char', t: aiText('char', `${ch.name} — ${cut(`${ch.description ?? ''} ${ch.personality ?? ''}`, 300)}`), v: ch.name, img: ch.avatar ? (c.getThumbnailUrl?.('avatar', ch.avatar) ?? '') : '' });
}
// his proposal to meet: my answer rides along with my next message
function dateAnswer(id, i, yes) {
    const d = data(), p = d?.people?.[id], m = p?.msgs?.[Number(i)]; if (!m || m.kind !== 'date' || m.st !== 'ask') return;
    m.st = yes ? 'ok' : 'no'; if (yes) { p.date = { when: m.when, where: m.where, plan: '' }; if (p.status === 'match') p.ask = true; }
    p.msgs.push({ me: true, t: `(${yes ? 'accepted' : 'declined'} the proposal to meet: ${m.when} @ ${m.where})`, v: yes ? '📅 약속 수락' : '📅 약속 거절' });
    save(); setStory(); render();
}
// 🎯 his mission: say it is done and the claim goes with your next message. He reads the chat; a bluff costs you.
function missionClaim(id, pass = false) {
    const d = data(), p = d?.people?.[id], m = p?.mission; if (!m) return;
    if (pass) { p.mission = null; ui.mOpen = false; } else m.claimed = !m.claimed;
    save(); render();
}
function gift(id) {
    const d = data(), p = d?.people?.[id]; if (!p || p.status === 'gone' || busy(id) || locked(d, id)) return;
    if (d.rubies < COST.gift) return toast('루비가 모자라요');
    d.rubies -= COST.gift; ui.who = id; return push({ me: true, t: `(sent you a gift of ${COST.gift} rubies)`, v: `◆ 루비 ${COST.gift}개 선물` });
}
// 👑 royal match: the two of you only. He agrees only if he already likes you enough.
function royal(id) {
    const d = data(), p = d?.people?.[id]; if (!p || p.status === 'gone') return;
    if (d.royal === id) { if (globalThis.confirm && !globalThis.confirm('로얄매칭을 풀까요? 호감도가 크게 떨어져요.')) return; d.royal = ''; const l0 = p.like; p.like = clamp(p.like - 15, 0, 100); p.msgs.push({ sys: true, t: '로얄매칭을 풀었어요', dl: p.like - l0 }); }
    else if (d.royal) return toast('이미 로얄매칭 중이에요');
    else if (p.like >= 40) { d.royal = id; p.talking = 0; p.msgs.push({ sys: true, t: `👑 ${nm(p)}님과 로얄매칭이 됐어요. 서로 다른 사람과는 연락할 수 없어요` }); }
    else { const l0 = p.like; p.like = clamp(p.like - 3, 0, 100); p.msgs.push({ sys: true, t: `👑 ${nm(p)}님이 로얄매칭을 거절했어요. 아직 그 정도는 아니래요`, dl: p.like - l0 }); }
    save(); setStory(); render();
}
// 🗑 a stretch of the thread, from one bubble to another, is deleted; what it did to his liking is undone with it
const delSpan = () => (ui.del?.a == null ? null : [Math.min(ui.del.a, ui.del.b), Math.max(ui.del.a, ui.del.b)]);
const delSum = (p) => { const r = delSpan(); return r ? p.msgs.slice(r[0], r[1] + 1).reduce((n, m) => n + (m.dl || 0), 0) : 0; };
function delRange(id) {
    const d = data(), p = d?.people?.[id], r = delSpan(); if (!p || !r) return; if (busy(id)) return toast('답장을 기다리는 중이에요');
    const cutMsgs = p.msgs.slice(r[0], r[1] + 1), sum = delSum(p), toEnd = r[1] >= p.msgs.length - 1;
    if (p.memoAt) { const ord = p.msgs.slice(0, r[0]).filter((m) => !m.sys).length; p.memoAt = Math.max(0, p.memoAt - cutMsgs.filter((m) => !m.sys).filter((_, k) => ord + k < p.memoAt).length); }
    p.msgs.splice(r[0], cutMsgs.length);
    p.like = clamp(p.like - sum, 0, 100); delete p.redo; if (toEnd) p.last = 0;
    // the block was in the deleted stretch: it is lifted
    if (p.blocked && cutMsgs.some((m) => m.blk || (m.sys && /차단했어요$/.test(m.t ?? '')))) unblock(d, p);
    // he had walked out inside the deleted stretch: he is back
    if (p.status === 'gone' && toEnd && !p.blocked && p.like > 0) { p.status = p.was === 'story' ? 'story' : 'match'; delete p.was; }
    // the wish to meet came from liking that is gone again
    if (p.status === 'match' && p.like < evAt() && !p.date?.when) { p.ask = false; p.asked = false; }
    if (!p.msgs.some((m) => !m.sys)) p.unread = 0;
    ui.del = null; save(); setStory(); toast(`🗑 ${cutMsgs.length}개를 지웠어요${sum ? ` · ♥ ${sum > 0 ? '−' : '+'}${Math.abs(sum)}` : ''}`); render();
}
function reveal(id) {
    const d = data(), p = d?.people?.[id]; if (!p || p.open) return;
    if (d.tickets > 0) d.tickets--; else if (d.rubies >= COST.info) d.rubies -= COST.info; else return toast('루비가 모자라요');
    p.open = true; save(); render();
}

function review(id, text) {
    const d = data(), p = d?.people?.[id], n = Number(ui.stars) || 0; if (!p || !n) return toast('별점을 골라 주세요'); if (busy(id)) return toast('답장을 기다리는 중이에요');
    const v = String(text ?? '').trim().slice(0, 300);
    (v ? (trOn() ? tr(v, 'en') : toEn(v)) : Promise.resolve('')).then((en) => {
        p.review = { n, t: en || v, v }; for (const k of [...p.tags, p.type].filter(Boolean)) d.taste[k] = (d.taste[k] ?? 0) + (n >= 4 ? 2 : n <= 2 ? -2 : 0);
        p.msgs.push({ sys: true, t: `📝 후기 ${'★'.repeat(n)}${'☆'.repeat(5 - n)}${v ? ` · ${v}` : ''} (상대에겐 안 보여요)` });
        if (!p.met) { susUp(d, p.alibiEn ? 6 : 12, `${myName()} coming home late without much of an explanation`, '늦게 들어옴'); leaveTrace(d, p); if (sneaking(d) && !knowsOf(p, d) && Math.random() < (d.rel.mode === 'caught' ? .3 : .12)) { const h = LEARN_HOW[Math.floor(Math.random() * LEARN_HOW.length)]; heLearns(d, p, h[0].replace('{who}', relWho(d)), h[1]); } }
        if (!p.met) hideDate(d, p);
        p.afterDate = true; p.met = true; ui.review = ''; ui.stars = 0; save(); setStory(); render(); reply(id, true);
    });
}
// ---------- 🌊 surf: two strangers, no profiles, no manners ----------
async function surfStart() {
    const d = data(); if (!d || busy('surf') || d.royal) return;
    const g = rollGuest(d), known = g === 'known' ? knownOf(d) : null;
    // 👻 the bot answers from its script: no call at all
    if (g === 'bot') { const sp = BOT_SPAM[botLang()][Math.floor(Math.random() * 4)]; d.surf = { kind: 'bot', bot: true, core: '', msgs: [await seen(sp[0]), await seen(sp[1])], ask: '', n: 0 }; save(); return render(); }
    const job = begin('surf'), cid = here(); d.surf = null; render();
    try {
        const gl = guestLine(d, { kind: g, known }), newStalker = g === 'stalker' && (!d.stalker || d.stalker.off);
        const res = await ask('You play an anonymous stranger on Surf, the random chat inside the dating app Fling. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
Surf is the lawless corner of an adults-only app: two people paired at random, no names, no profiles, no moderation, nothing to lose. ${(SURFY[cfg().surfy] ?? SURFY.normal)[1]} ${gl ? `This time the stranger is a particular kind of man. ${gl}` : 'Invent one such adult man who lives in this world.'}${sexSeen(d) ? ` Surf shows each side only the other's sex: the other person is ${sexSeen(d)}. Give him his own orientation and say it in core; if he is not into ${mySex(d) === 'm' ? 'men' : 'women'}, he may say so, joke about it or skip.` : ''} He usually speaks first, with whatever is on his mind and not with an advert for himself. Write his texts in ${outLang()}.
${NET_VOICE}${moodText() ? `\n${moodText()}` : ''}
JSON: {"core":"two English sentences: who he is, his mood, what he wants from Surf right now, and — if he is the kind who turns — what flips him",${newStalker ? '"handle":"the nickname he goes by on Fling, in the language of the setting",' : ''}"say":[zero to two opening texts]}`, noteFor('surf'));
        still(cid); const o = jsonOf(res); if (!o?.core) throw new Error('연결 실패');
        d.surf = { core: String(o.core).slice(0, 400), msgs: [], ask: '', ...(g ? { kind: g } : {}), ...(known ? { known } : {}) };
        if (g === 'stalker') { if (newStalker) d.stalker = { h: String(o.handle ?? '').trim().slice(0, 24) || '익명의 팬', core: String(o.core).slice(0, 300), n: 1 }; else d.stalker.n = (d.stalker.n ?? 1) + 1; }
        for (const t of (Array.isArray(o.say) ? o.say : []).slice(0, 2)) if (String(t).trim()) d.surf.msgs.push(await seen(String(t).slice(0, 6000)));
    } catch (e) { toast(`${e?.message ?? e}. 다시 눌러 주세요.`); }
    done('surf', job); if (here() === cid) save(); render();
}
// ---------- ✉️ blind chats: a stranger on Surf, or the man behind a board post. Nobody sees who anyone is until both agree ----------
// key 'surf' is the one Surf chat; any other key is a blind note thread from the board
const blindOf = (d, key) => (key === 'surf' ? d?.surf : d?.notes?.[key]);
// 🗯 how strangers really write on an anonymous board or in a random chat — not a fan club, not a counselor
const NET_VOICE = `How people write here: like real users of an online community, not like characters being nice. Mostly short and offhand — a few words or one line is normal, a long message is rare; casual speech, slang and internet shorthand (in Korean: ㅋㅋ, ㄹㅇ, ㅇㅇ, 반말 or 음슴체 mixed in), typos are fine. Most people are indifferent, nosy, jokey, smug or a bit snarky; praise is rare and offhand (a few words at most), never a speech. Nobody reads the poster's qualities back to them, lists their charms, comforts or reassures them like a counselor, or gives advice nobody asked for. A stranger opens with one short line — a greeting, a question, a joke about the post — never a paragraph about how attractive the other person is.
No two people sound alike, and nobody sounds like a helpful assistant or a polite bot: no tidy full sentences in a row, no balanced opinions, no 존댓말 speeches.`;
// the board itself is rawer still
const bC = () => clamp(Math.round(Number(cfg().boardC ?? 6)), 0, 15);
const BOARD_RAW = `The board is raw and unfiltered, like an anonymous forum where people say what they would never say with their name on it: crude, petty, jealous, horny, mean, trolling, swearing freely (in Korean: ㅅㅂ, ㅈㄴ, 개-, ㅋㅋㅋㅋ), roasting each other, half-reading posts and replying anyway. Some comments are just a laugh, an emoji-less one-word reaction or an off-topic jab.`;
// 🌏 every country's boards have their own manners: the board follows the 🌏 people-style setting, or else the setting's own country
const CULTURE = {
    kr: 'a Korean community board (the manners of DC Inside, theqoo, Blind and the dating boards of Korean apps): 음슴체 and 반말, ㅋㅋ and ㅠㅠ, handles like "ㅇㅇ" with a partial IP or a throwaway nickname, 추천 and 비추, 개념글, 후기 with a 3줄 요약, 주작 accusations, 남녀 갈등 flaring up in the comments, talk of 스펙, age and 결정사 grades',
    jp: 'a Japanese anonymous board (2ch/5ch and Girls Channel manners): default "名無しさん" handles with short ID hashes, >>number anchors, 草 and w, kaomoji, flat cynical openers, 婚活 talk of income, age and height, ネタ vs マジ arguments',
    cn: 'a Chinese-language forum (PTT, Dcard, Douban and Weibo manners): 原PO and floor numbers (2F, 3F), 推 and 噓, 求後續, sharp talk about money, family pressure and 相親, 渣男 call-outs',
    us: 'an American forum (Reddit, Yik Yak and Tea-app manners): OP, throwaway handles, upvotes, "UPDATE:" and "EDIT:" lines, TL;DR, NTA/YTA verdicts, "are we dating the same guy" call-outs, red-flag and green-flag talk, deadpan sarcasm',
    eu: 'a European board (Jodel, Reddit and local-forum manners): the city\'s local slang, dry humour and irony, frank talk about sex and money, less drama than elsewhere, in-jokes about the city and its bars',
    mix: 'an international board: users from many countries with their own slang and manners, now and then misreading each other, arguing about whose dating culture is worse',
};
const cultureLine = () => { const c = CULTURE[cfg().origin]; return c ? `The board runs like ${c}. Keep those manners even when writing in ${outLang()}.` : `The board runs like the online communities of the country or region the setting is in (Korea: DC Inside, theqoo and Blind manners; Japan: 2ch/5ch; Taiwan, Hong Kong, China: PTT, Dcard, Douban; America: Reddit, Yik Yak; Europe: Jodel, Reddit; and so on); in an invented or historical world, that world's own equivalent. Handles, slang, in-jokes, what gets praised and what gets mocked all follow that culture, even when written in ${outLang()}. It is still the board of a dating app: dating is what people come here to talk about.`; };
const boardVoice = () => `${NET_VOICE} ${BOARD_RAW} ${cultureLine()} ${BOARD_GEM}`;
// 📐 what a real dating-app board looks like: what gets posted, and how lopsided likes and comments are
const BOARD_MIX = `What gets posted, roughly: most posts are about life on Fling — openers that worked or flopped, matches, first dates and date recaps, ghosting and breadcrumbing, profile pictures and bios (asking for a roast or a rating), tiers and profile reviews, rubies and paid features, red flags, someone spotted on two apps, success stories, men vs women complaints; a few are the users' everyday lives as people who date (work, roommates, loneliness, the weekend, being drunk at 2am), and even those lean back toward dating. What goes up fits the hour now: late at night drunk, lonely, horny or overthinking posts; at lunch quick rants; after a weekend date recaps.
Shape it like a real board: about half the posts are short (a line or two), a third run a few sentences, one or two are long stories or rants of several paragraphs. Likes are lopsided: most posts 0-15, a couple 20-50, at most one big hit in the 60-99 range. Most comment sections are small and one or two are crowded. About one post in six has a photo.`;
// with 「글 열 때 댓글 받기」 off, a post's count is what it really has: nothing waits to be written on opening
const cnt = (p) => (cfg().cmtOpen ? Math.max(Number(p.cn) || 0, (p.comments ?? []).length) : (p.comments ?? []).length);
const blindJob = (key) => (key === 'surf' ? 'surf' : `n:${key}`);
const blindThread = (b, me, him) => b.msgs.filter((m) => !m.sys).slice(-30).map((m) => `${m.me ? me : him}: ${m.t}${rxEn(m, me, him)}`).join('\n');
const blindLive = (b) => b.msgs.filter((m) => !m.sys).length;
async function blindReply(key) {
    const d = data(), b = blindOf(d, key); if (!b || b.gone) return;
    if (b.bot) return botReply(key);
    const surf = key === 'surf', job = begin(blindJob(key)), cid = here(); render();
    try {
        const who = surf ? `You: ${b.core}
You know nothing about the other person except what they type${sexSeen(d) ? ` and that they are ${sexSeen(d)}` : ''}. No names unless given.
You owe them nothing and hold nothing back: swear, proposition, insult, mock, overshare, ramble, flirt badly, go cold, or warm up if they somehow earn it. You do not turn polite because they are. When you are bored, offended or done, leave mid-conversation, often with a parting shot; most chats here end that way.${guestLine(d, b) ? `\n${guestLine(d, b)}` : ''}\n${NET_VOICE}` : `${b.mine && b.pub ? `${myName()} wrote this post openly on Fling's board, under their own profile: "${b.post}". You read it, looked at their profile (${meLine(d)}) and sent them a note. You know their name and everything on that profile, so you never ask what it already says; you react to it. You yourself stay anonymous to them for now.` : b.mine ? `The other person wrote this on Fling's board: "${b.post}".${b.hisPost ? ` It was under your own post: "${b.hisPost}".` : ''}${b.hisCmt ? ` You had commented there yourself, as "${b.who}": "${b.hisCmt}" — you remember it, and so may they.` : ''} You read it and sent them a blind note.` : b.cmt ? `On Fling's board, under the post "${b.post}", you wrote this anonymous comment as "${b.who}": "${b.cmt}".${b.said ? `\nThe comments there (the user commented anonymously too):\n${b.said}` : ''}\nThe other person read it and sent you a blind note.` : `You wrote this ${b.hisPub ? 'post openly, under your own name,' : 'anonymous post'} on Fling's board as "${b.who}": "${b.post}". The other person read it and sent you a blind note${b.hisPub ? '; they know your name from the post, but neither of you sees the other\'s profile' : ''}.`}${b.meOpen && !(b.mine && b.pub) ? `\nThey have just chosen to show you their Fling profile, so now you know who they are: ${myName()}: ${meLine(d)}. React to it honestly, and never ask what it already says. Your own profile stays hidden.` : ''}${b.core ? `\nWho you really are: ${b.core}` : ''}
${b.mine && b.pub ? (b.him ? `You have since shown ${myName()} your real profile too, so you both know who the other is. Be who you are.` : `Your own name, profile and photo stay hidden from ${myName()}; they know only what you type, and you may be making some of it up. Be who you are: curious, flirty, guarded, teasing, honest or not.`) : b.him || b.meOpen ? `Blind notes started with both of you hidden. ${b.him ? 'You have since shown them your real profile' : 'You are still hidden from them'}; ${b.meOpen ? `they have since shown you theirs: ${myName()} — ${meLine(d)}` : (b.mine ? `they are still hidden from you; all you saw was how they show on the board: ${meOnBoard(d, false, b.myH)} — you know that much, and never ask what you could already see` : 'they are still hidden from you, so you do not know their tier or anything else on their profile; never guess it')}.${b.him ? ` What they see on your profile: ${b.him.name}${b.him.age ? `, ${b.him.age}` : ''}${b.him.job ? `, ${b.him.job}` : ''}; your ${tierEn(Number(b.him.rating) || handleScore(b.him.name))}${b.him.bio ? `; your line: "${cut(b.him.bio, 150)}"` : ''}.` : ''} Be who you are: curious, flirty, guarded, teasing, honest or not.` : 'Blind notes hide everything: neither of you sees the other\'s name, profile or photo. You know only what they type, and they may be making all of it up; so may you. Be who you are: curious, flirty, guarded, teasing, honest or not.'}\n${NET_VOICE}`;
        const res = await ask(surf ? 'You play an anonymous stranger on Surf, the random chat inside the dating app Fling. Stay him. Answer with JSON only, no other text.' : 'You are an anonymous man trading blind notes with a stranger on the anonymous board of the dating app Fling. Stay him. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
${who}${!surf && b.stalk ? `\n${stalkerLine(d, 'note')}` : ''}${moodText() ? `\n${moodText()}` : ''}

Thread (oldest first):
${blindThread(b, 'Stranger', 'You') || '(nothing yet)'}

${['emoji', 'swear'].map(moodLine).filter(Boolean).join(' ')}
Reply with ${moodLine('len')} in ${outLang()}${surf ? ', or none if you just leave' : ''}.
Fling lets either side offer to reveal profiles; once both agree, each sees the other's real profile and the chat moves to a normal room. ${b.ask === 'him' ? 'You have offered to reveal profiles and are waiting for their answer; do not offer again. ' : ''}${b.ask === 'me' ? 'The stranger has just offered to reveal profiles. Decide as you really would: accept only if you are curious enough to want to see who they are. Set "reveal" to "accept" or "decline" and react in your texts.' : 'If, after a real back-and-forth, you are curious enough to want to see who they are, you may offer it yourself: "reveal":"offer" (rarely, never in your first few texts). Otherwise "reveal":null.'}
interest = how much you want to know who they are, 0 to 100.
JSON: {${b.core ? '' : '"core":"two English sentences: who you really are, and what you want from this chat",'}${b.kind === 'known' && !b.knows ? '"knows":false,' : ''}"say":["..."],"photo":null or "what a photo you attach shows — now and then, when it fits the moment (a selfie, a body shot, what you are doing right now), in ${outLang()}",${apOn() ? `"art":null or ${ART_JSON},` : ''}"leave":false,"heart":false,"reveal":null,"interest":0,"gift":0${surf || b.him ? '' : ',"show":false'}}${surf || b.him ? '' : '\nshow = true only if you decide, on your own, to show them your real Fling profile now while they stay anonymous — to prove you are real, because you like them, or to make a move. Rarely, never in your first couple of notes, and only once.'}${b.him ? `\nYou already chose to show them your real Fling profile, so they know who you are: ${b.him.name}${b.him.age ? `, ${b.him.age}` : ''}${b.him.job ? `, ${b.him.job}` : ''} — "${cut(b.him.bio ?? '', 200)}". They are still anonymous to you unless they show theirs.` : ''}${'\nheart = true to ♥-react to their latest note when you really like it; not every time.\nRubies are Fling\'s currency. gift = rubies you send them: 0 almost always; a few (1 to 10) only when you really want to — to thank them for rubies they sent, to sweeten an ask, or because they delighted you.'}${apOn() ? `\n${ART_RULE}` : ''}`, noteFor(surf ? 'surf' : 'board'));
        still(cid); const o = jsonOf(res), say = (Array.isArray(o?.say) ? o.say : o?.say ? [o.say] : sayOf(res)).map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 12);
        if (!o && !say.length) throw new Error('답을 못 읽었어요');
        if (!say.length && !surf && !o?.leave && !o?.reveal && !String(o?.photo ?? '').trim()) throw new Error('빈 답장');
        if (!b.core && o?.core) b.core = String(o.core).slice(0, 400);
        tick(d, .5, 3); stamp(d); const len0 = b.msgs.length, here0 = () => ui.open && ((surf && ui.view === 'surf') || (ui.view === 'note' && ui.note === key));
        if (o?.heart === true) { const mm = b.msgs.findLast((x) => x.me && !x.sys); if (mm) mm.heart = true; }
        b.msgs.push(...await Promise.all(say.map((t) => seen(t.slice(0, 6000)))));
        const bph = String(o?.photo ?? '').trim(); if (bph && bph.toLowerCase() !== 'null') { b.msgs.push(snap({ kind: 'photo', t: aiText('photo', bph.slice(0, 600)), v: (await tr(bph)) || bph }, o.art)); if (!(ui.open && ((surf && ui.view === 'surf') || (ui.view === 'note' && ui.note === key)))) b.unread = (b.unread ?? 0) + 1; }
        const bg = clamp(Math.round(Number(o?.gift)) || 0, 0, 10); if (bg) { d.rubies += bg; b.msgs.push({ sys: true, t: `◆ 상대가 루비 ${bg}개를 보냈어요` }); }
        if (Number.isFinite(Number(o?.interest))) b.interest = clamp(Math.round(Number(o.interest)), 0, 100);
        // 😳 he realized who the stranger is
        if (b.kind === 'known' && !b.knows && o?.knows === true) { b.knows = true; b.msgs.push({ sys: true, t: `😳 상대가 나를 알아본 것 같아요` }); if (b.known?.partner) susUp(d, 18, `${relWho(d)} ran into ${myName()} on Fling's random chat`, '서핑에서 마주침'); }
        if (!(ui.open && ((surf && ui.view === 'surf') || (ui.view === 'note' && ui.note === key))) && say.length) b.unread = (b.unread ?? 0) + say.length;
        if (!surf && !b.him && o?.show === true && blindLive(b) >= 3 && !d.royal) { done(blindJob(key), job); if (here() === cid) save(); himShow(key); return; }
        const rv = String(o?.reveal ?? '').toLowerCase().trim();
        if (b.ask === 'me' && rv === 'accept') { done(blindJob(key), job); return unveil(key); }
        if (b.ask === 'me' && rv !== 'accept' && rv !== 'decline' && (b.askN = (b.askN ?? 0) + 1) >= 2) { b.ask = ''; b.askN = 0; b.msgs.push({ sys: true, t: '🤝 상대가 대답을 안 했어요' }); }
        if (b.ask === 'me' && rv === 'decline') { b.ask = ''; b.msgs.push({ sys: true, t: '🤝 상대가 프로필 공개를 거절했어요' }); }
        else if (!b.ask && rv === 'offer' && blindLive(b) >= 4 && !d.royal) b.ask = 'him';
        if (here0()) stagger(blindJob(key), len0, b.msgs);
        if ((o?.leave && surf) || (surf && !say.length)) { b.gone = true; b.msgs.push({ sys: true, t: `상대가 나갔어요${b.kind && GUESTS[b.kind] ? ` · 정체는 ${Array.isArray(GUESTS[b.kind]) ? GUESTS[b.kind][0] : GUESTS[b.kind]}${b.kind === 'known' && b.known ? ` ${b.known.name}` : ''}` : ''}` }); }
        else if (o?.leave) { b.gone = true; b.msgs.push({ sys: true, t: '상대가 쪽지를 그만 보냈어요' }); }
    } catch (e) { toast(`답장을 못 받았어요: ${e?.message ?? e}`); }
    if (b.msgs.length > 200) b.msgs = b.msgs.slice(-200);
    done(blindJob(key), job); if (here() === cid) save(); render(); badge();
}
// 🤝 I offer, he decides; he offers, I decide
function revealAsk(key) {
    const d = data(), b = blindOf(d, key); if (!b || b.gone || b.ask || busy(blindJob(key))) return;
    if (d.royal) return toast('로얄매칭 중에는 프로필을 공개할 수 없어요');
    b.ask = 'me'; b.askN = 0; b.msgs.push({ sys: true, t: '🤝 프로필 공개를 제안했어요' }); save(); blindReply(key);
}
function revealAnswer(key, yes) {
    const d = data(), b = blindOf(d, key); if (!b || b.ask !== 'him') return;
    if (yes) return unveil(key);
    b.ask = ''; b.msgs.push({ me: true, t: '(declined to reveal profiles, for now)', v: '🤝 공개는 아직이요' }); save(); render();
}
// both agreed: his real profile is written to fit everything he showed, and the chat moves to a normal room
// his real profile, written from the notes: when both reveal, or when he shows his first
async function himCard(d, b, key, first) {
    const alt = key !== 'surf' && altOf(d, b.who); if (alt) return altOut(d, alt, 'note');
    await packReady(); recycle(d);
    const u = myName(), taken = [...Object.values(d.people).map((x) => x.name), ...d.deck.map((x) => x.name)];
    const res = await ask('You write one dating-app profile for a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

An anonymous man and ${u} have been ${key === 'surf' ? 'chatting at random on Surf' : 'trading blind notes on the anonymous board'} of Fling, the dating app of this world, and ${first ? `he just chose to show his real profile first, while ${u} stays anonymous` : 'both just agreed to show their real profiles'}. Write his real profile. It fits what he has shown of himself, though he may have lied about some details; the profile is the truth.
Who he is: ${b.core || 'unknown'}${b.hisName ? `\nHe posted openly as ${b.hisName}${b.hisLine ? ` (${b.hisLine})` : ''}: keep that name and those facts.` : ''}${b.post ? `\nThe board post the notes began with: "${b.post}"` : ''}${b.cmt ? `\nHis comment under it, which the notes began with: "${b.cmt}"` : ''}
Their chat (oldest first):
${blindThread(b, `${u} (anonymous then)`, 'He')}
${!first || b.meOpen || b.pub ? `\n${u}'s Fling profile, which he can see: ${meLine(d)}\n` : ''}
He is an adult man who lives in this world and is not anyone from the story (not: ${list(taken)}).
${originLine()}${packText(d, taken)}
Write name, job, bio, badges and opener in ${outLang()}; the opener is ${first ? `the note he sends along with his profile` : `what he texts now that he sees ${u}'s profile for the first time`}.
JSON: {"cards":[${cardJson(u)}]}`, noteFor(key === 'surf' ? 'surf' : 'board'));
    const o = jsonOf(res), x = (Array.isArray(o?.cards) ? o.cards : [o]).find((v) => v?.name); if (!x) throw new Error('프로필을 못 받았어요');
    const [c] = await showCards([dress(norm(x, 0), d)]); return c;
}
// 🕶 the card man behind a handle, while I have not started talking to him
const altOf = (d, who) => (plainHandle(who) ? null : [...d.deck, ...(d.passed ?? [])].find((c) => c.alt?.h === who && !d.people[c.id]) ?? null);
const altCore = (c) => `You are really ${c.name}${c.age ? `, ${c.age}` : ''}${c.job ? `, ${c.job}` : ''} — a man on Fling whose card the user may have swiped past ("${cut(c.bio, 100)}"). On the board you write under this handle, and you keep who you are to yourself for now.`;
// he is found out: his own card comes forward (out of the deck or the passed pile) with the handle on it
function altOut(d, c, how) {
    d.deck = d.deck.filter((x) => x.id !== c.id); d.passed = (d.passed ?? []).filter((x) => x.id !== c.id);
    c.mid = c.alt.h; c.midT = c.alt.t; c.midVia = how; delete c.gone; return c;
}
// 🌙 Midnight Card: once a Fling day, one man I have seen on the board turns up as a real card
// 👤 an ordinary man who wrote openly on the board: his real card, made once from his name, his profile line and what he wrote, then kept
async function pubCard(k) {
    const d = data(), [pid, key] = String(k).split('|'), p = d?.board?.find((x) => x.id === pid); if (!p) return toast('지나간 글이라 화면에서 내려갔어요');
    const [ci, ri] = key === 'p' ? [] : key.split(':').map(Number), x = key === 'p' ? p : ri != null && !Number.isNaN(ri) ? p.comments[ci]?.re?.[ri] : p.comments[ci];
    if (!x || !x.pub || x.man || x.sex !== 'm') return;
    if (blockedBy(d, { name: x.who })) return toast('🚫 나를 차단한 사람이에요');
    // the same man is written once: by this post's card, or by his name wherever he already is, or from the copy kept when he was first opened
    const live = [...d.deck, ...(d.passed ?? [])], ppl = Object.values(d.people).filter((q) => q.status !== 'gone');
    let had = (x.card && (live.find((c) => c.id === x.card) || ppl.find((q) => q.id === x.card))) || [...live, ...ppl].find((c) => c.openSaid != null && c.name === x.who);
    if (!had && d.pubCards?.[x.who] && !Object.values(d.people).some((q) => q.name === x.who)) had = JSON.parse(JSON.stringify(d.pubCards[x.who]));
    if (had) x.card = had.id;
    else if (Object.values(d.people).some((q) => q.name === x.who && q.status === 'gone')) return toast('이미 대화방을 나간 사람이에요');
    if (had) { if (d.people[had.id]) { ui.view = 'talk'; ui.who = had.id; ui.prof = true; } else { d.deck = [had, ...d.deck.filter((c) => c.id !== had.id)]; d.passed = (d.passed ?? []).filter((c) => c.id !== had.id); ui.view = 'meet'; ui.more = true; } save(); return render(); }
    if (d.royal) return toast('로얄매칭 중이라 다른 사람 프로필은 못 열어요');
    if (busy('pubc')) return; const job = begin('pubc'), cid = here(), u = myName(); toast(`👤 ${x.who}님 프로필을 여는 중이에요`); render();
    try {
        await packReady();
        const taken = [...Object.values(d.people).map((q) => q.name), ...d.deck.map((q) => q.name), ...(d.passed ?? []).map((q) => q.name)];
        const res = await ask('You write one dating-app profile for a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

On the board of Fling, the dating app of this world, a man wrote openly under his own profile, as "${x.who}"${x.pl?.t ? ` (his profile line: "${x.pl.t}")` : ''}: "${cut(x.t, 600)}"${key === 'p' ? '' : ` — a comment under the post "${cut(p.t, 200)}"`}.
${u} opened his profile. Write it: his name is ${x.who} (keep it), and everything fits his profile line and the way he wrote. He is an adult man who lives in this world and is not anyone from the story (not: ${list(taken)}).
${originLine()}${packText(d, taken)}
Write name, job, bio, badges and opener in ${outLang()}; the opener is what he would send ${u} if they match, and it may mention the board.
JSON: {"cards":[${cardJson(u)}]}`, noteFor('meet'));
        still(cid); const o = jsonOf(res), y = (Array.isArray(o?.cards) ? o.cards : [o]).find((v) => v?.name); if (!y) throw new Error('프로필을 못 만들었어요');
        const [c] = await showCards([dress(norm({ ...y, name: x.who }, 0), d)]); c.openSaid = cut(x.t, 400);
        x.card = c.id; (d.pubCards ??= {})[x.who] = JSON.parse(JSON.stringify(c)); d.deck = [c, ...d.deck]; ui.view = 'meet'; ui.more = true; toast(`👤 ${nm(c)}님 프로필이 만나기 맨 앞에 떴어요`);
    } catch (e) { toast(`프로필을 못 열었어요: ${e?.message ?? e}`); }
    done('pubc', job); if (here() === cid) save(); render();
}
async function midCard() {
    const d = data(); if (!d || !d.judge || d.royal || d.midDay === dayOf(d) || busy('mid')) return;
    const seenOn = []; for (const p of d.board) { if (!p.mine && !p.notice && !p.man && !p.pub && p.sex === 'm' && !plainHandle(p.who)) seenOn.push({ who: p.who, t: p.t, where: 'post' }); for (const c of [...(p.comments ?? []), ...(p.comments ?? []).flatMap((x) => x.re ?? [])]) if (!c.me && !c.man && !c.pub && c.sex === 'm' && !plainHandle(c.who)) seenOn.push({ who: c.who, t: c.t, where: `comment under "${cut(p.t, 120)}"` }); }
    const taken = [...Object.values(d.people).map((x) => x.name), ...d.deck.map((x) => x.name), ...(d.passed ?? []).map((x) => x.name)], done0 = new Set(d.midWho ?? []);
    const pool = seenOn.filter((x) => !done0.has(x.who)); if (!pool.length) return;
    // 🕶 a card man who wrote under a handle is the likeliest to be found out
    const alt = pool.find((x) => altOf(d, x.who)); if (alt && Math.random() < .6) {
        const c = altOut(d, altOf(d, alt.who), 'mid'); d.deck = [c, ...d.deck]; d.midDay = dayOf(d); (d.midWho ??= []).push(alt.who); d.midWho = d.midWho.slice(-30);
        toast(`🌙 자정 카드: 게시판의 ${alt.who}… 카드에서 본 ${nm(c)}였어요`); save(); render(); return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)], u = myName(), job = begin('mid'), cid = here(); d.midDay = dayOf(d);
    try {
        await packReady();
        const res = await ask('You write one dating-app profile for a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

On the anonymous board of Fling, the dating app of this world, a man posts as "${pick.who}". He wrote (${pick.where}): "${cut(pick.t, 600)}"
Tonight Fling's Midnight Card shows ${u} the real profile of one man they have seen on the board, and it is him. Write his real profile: it fits what he wrote and how he wrote it, though people are not always what they seem online. He is an adult man who lives in this world and is not anyone from the story (not: ${list(taken)}).
${originLine()}${packText(d, taken)}
Write name, job, bio, badges and opener in ${outLang()}; the opener is what he would send ${u} if they match, and it may own up to being "${pick.who}" from the board.
JSON: {"cards":[${cardJson(u)}]}`, noteFor('meet'));
        still(cid); const o = jsonOf(res), x = (Array.isArray(o?.cards) ? o.cards : [o]).find((v) => v?.name); if (!x) throw new Error('no card');
        const [c] = await showCards([dress(norm(x, 0), d)]); c.mid = pick.who; c.midT = cut(pick.t, 400);
        d.deck = [c, ...d.deck]; (d.midWho ??= []).push(pick.who); d.midWho = d.midWho.slice(-30);
        toast(`🌙 자정 카드: 게시판의 ${pick.who}가 카드로 떴어요`);
    } catch (e) { delete d.midDay; }
    done('mid', job); if (here() === cid) save(); render();
}
// 👤 he shows who he is first; I stay anonymous until I show mine or we both agree
async function himShow(key) {
    const d = data(), b = blindOf(d, key); if (!b || b.him || busy(`u:${key}`)) return;
    const job = begin(`u:${key}`), cid = here(); render();
    try {
        const c = await himCard(d, b, key, true); still(cid);
        b.him = c; b.msgs.push({ sys: true, t: `👤 상대가 먼저 프로필을 보여 줬어요: ${nm(c)}` });
        if (c.opener) b.msgs.push({ t: c.opener, ...(c.v?.opener ? { v: c.v.opener } : {}) });
        if (!(ui.open && ui.view === 'note' && ui.note === key)) { b.unread = (b.unread ?? 0) + 1; toast(`👤 쪽지 상대가 먼저 프로필을 보여 줬어요: ${nm(c)}`); }
    } catch (e) { toast(`상대 프로필을 못 받았어요: ${e?.message ?? e}`); }
    done(`u:${key}`, job); if (here() === cid) save(); render(); badge();
}
async function unveil(key) {
    const d = data(), b = blindOf(d, key); if (!b || busy(`u:${key}`)) return;
    if (d.royal) { b.ask = ''; save(); render(); return toast('로얄매칭 중에는 프로필을 공개할 수 없어요'); }
    const job = begin(`u:${key}`), cid = here(); render();
    try {
        const shown = !!b.him, c = b.him ?? await himCard(d, b, key, false); still(cid);
        const p = d.people[c.id] = { ...c, like: clamp(Math.round((b.interest ?? 40) * .35), 8, 35), msgs: [...b.msgs.filter((m) => !m.sys).map((m) => ({ ...m })), { sys: true, t: '🤝 서로 프로필을 공개했어요' }], status: 'match', unread: 0, at: Date.now(), blind: key === 'surf' ? 'surf' : 'note', blindN: b.msgs.filter((m) => !m.sys).length, since: now(d), sinceTurn: turnNo() };
        if (c.opener && !shown) p.msgs.push({ t: c.opener, ...(c.v?.opener ? { v: c.v.opener } : {}) });
        p.seenAt = now(d);
        if (key === 'surf') d.surf = null; else delete d.notes[key];
        // the reveal is shown if I am still looking at that chat; otherwise a note says it happened
        if (ui.open && (ui.view === 'surf' || ui.view === 'note') && (key === 'surf' ? ui.view === 'surf' : ui.note === key)) { ui.note = ''; ui.view = 'meet'; ui.match = c.id; } else toast(`🤝 ${nm(c)}님과 정체가 공개됐어요`);
    } catch (e) { if (b) b.ask = ''; toast(`공개하지 못했어요: ${e?.message ?? e}`); }
    done(`u:${key}`, job); if (here() === cid) save(); render(); badge();
}
// a board post: open a blind note thread with whoever wrote it
function noteOpen(d, postId) {
    const p = d.board.find((x) => x.id === postId); if (!p || p.mine) return;
    const id = sameNote(d, p.who)?.id ?? `n${p.id}`; d.notes ??= {};
    d.notes[id] ??= { id, who: p.who, post: cut(p.t, 600), myH: myHandle(d), msgs: [], ask: '', ...(p.pub ? { hisPub: true, ...(p.man ? {} : { hisName: p.who, ...(p.pl?.t ? { hisLine: p.pl.t } : {}) }) } : {}), ...(altOf(d, p.who) ? { core: altCore(altOf(d, p.who)) } : {}), at: Date.now() };
    ui.view = 'note'; ui.note = id; ui.plus = false; ui.attach = ''; ui.attPic = ''; d.notes[id].unread = 0; save();
}
// a comment or reply: open a blind note thread with whoever wrote it; he remembers the post and what was said under it
function noteOpenC(d, k) {
    const [pid, ci, ri] = k.split(':'), p = d.board.find((x) => x.id === pid), c = p?.comments?.[Number(ci)], x = ri != null ? c?.re?.[Number(ri)] : c; if (!x || x.me || x.man) return;
    const h = [...`${pid}|${x.who}`].reduce((n, ch) => (n * 31 + ch.codePointAt(0)) % 1e9, 7).toString(36), id = sameNote(d, x.who)?.id ?? `nc${h}`; d.notes ??= {};
    const said = [c, ...(c.re ?? [])].map((y) => `${y.me ? 'the user' : y === x ? `"${x.who}" (him)` : `"${y.who}"`}: ${cut(y.t, 300)}`).join('\n');
    d.notes[id] ??= { id, who: x.who, post: cut(p.t, 600), cmt: cut(x.t, 600), said: cut(said, 1500), myH: myHandle(d), msgs: [], ask: '', ...(x.pub ? { hisPub: true, hisName: x.who, ...(x.pl?.t ? { hisLine: x.pl.t } : {}) } : {}), ...(altOf(d, x.who) ? { core: altCore(altOf(d, x.who)) } : {}), at: Date.now() };
    ui.view = 'note'; ui.note = id; ui.plus = false; ui.attach = ''; ui.attPic = ''; d.notes[id].unread = 0; save();
}
// the board posts I hearted: the only ones kept when new posts come in, and the ones Fling's people remember
const keptPosts = (d) => [...(d?.board ?? []), ...(d?.boardLog ?? [])].filter((b) => b.saved);
// 🗂 the board remembers what went by: inside the board (new posts, comments, notes) all of it counts, best posts and the team's notices first; the chat rooms know only what I hearted
const postLine = (p, n = 120) => `${p.notice ? `[Fling team notice${p.ev && EVENTS[p.ev] ? ` — event: ${EVENTS[p.ev][1]}${evOn(p.ev) && data(false)?.ev?.pid === p.id ? ' (running now)' : ' (over)'}` : ''}] ` : p.best ? '[best post] ' : ''}${p.mine ? (p.pub ? `(by ${myName()}, openly) ` : oldMe(p, data(false)) ? `(by "${p.who}") ` : `(by the user, as "${myHandle(data())}") `) : p.man ? `(by ${p.man}, openly) ` : p.notice ? '' : p.pub ? `(by ${p.who}, openly under their own profile${p.pl?.t ? `: ${p.pl.t}` : ''}) ` : `(by "${p.who}"${data(false) ? gemEn(p, data(false), p) : ''}) `}"${p.title?.t ? `${cut(p.title.t, 80)} — ` : ''}${cut(p.t, n)}"${p.lookEn || p.look ? ` [photo: ${cut(p.lookEn || p.look, 80)}]` : ''} — ${score(p)} likes, ${cnt(p)} comments${(p.comments ?? []).length ? `, e.g. ${p.comments.slice(0, 2).map((c) => `${c.me ? 'the user' : `"${c.who}"`}: "${cut(c.t, 60)}"`).join('; ')}` : ''}`;
const memPosts = (d, n = 14) => { const rk = (p) => (p.notice ? 2 : p.best ? 1 : 0); return [...(d.board ?? []), ...(d.boardLog ?? [])].sort((a, b) => rk(b) - rk(a) || (b.at ?? 0) - (a.at ?? 0)).slice(0, n); };
const boardMem = (d, n = 14) => memPosts(d, n).map((p) => `- ${postLine(p)}`).join('\n');
// the same memory with numbers, so a new post can quote one or follow up on its own (P3)
const boardMemN = (mem) => mem.map((p, i) => `P${i + 1}. ${postLine(p)}`).join('\n');
// a post that leaves the screen is kept in short form, so the board still remembers it
const logPost = (p) => ({ id: p.id, at: p.at, who: p.who, sex: p.sex, ...(p.man ? { man: p.man } : {}), ...(p.pub ? { pub: true } : {}), ...(p.pl ? { pl: p.pl } : {}), ...(p.ev ? { ev: p.ev } : {}), ...(p.mine ? { mine: true } : {}), ...(p.saved ? { saved: true } : {}), ...(p.up ? { up: p.up } : {}), ...(p.best ? { best: true } : {}), ...(p.notice ? { notice: true } : {}), t: cut(p.t, 400), ...(p.title ? { title: { t: cut(p.title.t, 100), ...(p.title.v ? { v: cut(p.title.v, 100) } : {}) } } : {}), ...(p.lookEn || p.look ? { lookEn: cut(p.lookEn || p.look, 120) } : {}), likes: p.likes ?? 0, cn: cnt(p), comments: (p.comments ?? []).slice(0, 3).map((c) => ({ who: c.who, ...(c.me ? { me: true } : {}), t: cut(c.t, 120) })) });
// 🔥 the bar a post has to clear to be popular (and, the top three of those, best); the user sets it on the board
const hotCut = () => clamp(Math.round(Number(cfg().hotCut)) || 40, 5, 300);
// 🔥 best posts: the same bar for everyone, mine included; likes, comments and replies, fresher counts more
const heat = (p, d) => (score(p) + 3 * cnt(p) + 2 * (p.comments ?? []).reduce((n, c) => n + (c.re ?? []).length, 0)) * (now(d) - (p.at ?? now(d)) < DAY ? 1 : .5);
function bestUp(d) {
    const top = d.board.filter((p) => !p.notice && heat(p, d) >= hotCut()).sort((a, b) => heat(b, d) - heat(a, d)).slice(0, 3);
    for (const p of d.board) if (p.best && !top.includes(p) && now(d) - (p.bestAt ?? 0) > DAY) delete p.best;
    // the ◆ for my own best post comes once, and only past the usual bar, so lowering the cut cannot farm rubies
    for (const p of top) if (!p.best) { p.best = true; p.bestAt = now(d); if (p.mine && !p.bestPaid && heat(p, d) >= 40) { p.bestPaid = true; const r = rb(10); d.rubies += r; d.buzz = now(d) + DAY; toast(`🔥 내 글이 베스트에 올랐어요 · ◆ +${r} · 오늘 하루 눈에 더 띄어요`); bnote(d, `🔥 내 글이 베스트에 올랐어요 · ◆ +${r}`, { pid: p.id }); } }
}
// 🎉 the team's events: a notice announces one, and for a Fling day it really applies
const EVENTS = {
    ruby2: ['◆ 게시판 루비 2배', 'Double rubies on the board: whatever posts and comments earn pays twice.', '게시판 글 · 댓글로 받는 루비가 두 배예요'],
    half: ['🏷 유료 기능 반값', 'Half price on paid features: boosts, extra finds, likes, peeks and draws cost half.', '부스트 · 추가 찾기 · 좋아요 보기 · 숨긴 정보 · 뽑기가 반값이에요 (선물은 그대로)'],
    find: ['🔍 무료 찾기 +3', 'Three extra free finds today.', '오늘은 무료 「새 사람 찾기」가 3번 더 있어요'],
    more: ['👥 찾기마다 더 많이', 'Bigger batches: every find shows a few more men.', '찾을 때마다 사람이 두세 명 더 떠요'],
    clean: ['🧹 19금 단속', 'A crackdown on explicit posts: moderators remove sexual content, so people complain, hint with innuendo instead and keep it mostly clean.', '야한 글이 단속돼서 다들 돌려 말해요'],
};
function evOn(k, d = data(false)) { const e = d?.ev; return !!e && !!EVENTS[e.k] && (!k || e.k === k) && now(d) < (e.until ?? 0); }
const rb = (n) => n * (evOn('ruby2') ? 2 : 1);
const evLine = () => { const d = data(false); return evOn(null, d) ? `Right now Fling is running the team's event: ${EVENTS[d.ev.k][1]} People bring it up now and then.` : ''; };
function evBar(d) { if (!evOn(null, d)) return ''; const h = Math.max(1, Math.ceil((d.ev.until - now(d)) / HOUR)); return `<div class="ft-evbar" data-tip="${esc(EVENTS[d.ev.k][2] ?? '')} · 하루 동안 적용돼요"${d.ev.pid ? ` data-act="b-open" data-k="${d.ev.pid}"` : ''}>🎉 <b>${EVENTS[d.ev.k][0]}</b><small>${h}시간 남음</small></div>`; }
const noteUnread = (d) => Object.values(d?.notes ?? {}).reduce((n, x) => n + (x.unread ?? 0), 0);

// ---------- 📝 posts: likes and comments pay a few rubies ----------
// the men everyone on Fling has been seeing: anyone who turned up as a card
const menOnFling = (d) => { const got = new Set(); return [...Object.values(d.people).filter((p) => p.status !== 'gone'), ...d.deck, ...(d.passed ?? [])].filter((x) => x.name && !got.has(x.name) && got.add(x.name)); };
const hotList = (all) => [...all].sort((a, b) => (Number(b.rating) || 3) - (Number(a.rating) || 3) + Math.random() - .5).slice(0, 8).map((p) => { const g = gradeOf(Number(p.rating) || handleScore(p.name))[1]; return `${p.name}${p.age ? `, ${p.age}` : ''}${p.job ? `, ${p.job}` : ''}${TIER_EN[g] ? `, ${TIER_EN[g]} tier` : ''}${p.bio ? ` — "${cut(p.bio, 60)}"` : ''}`; });
// a comment or reply: anonymous under a handle, or openly by one of the men on Fling (then his profile can be opened)
const sexOf = (v) => (/^m/i.test(String(v ?? '')) ? 'm' : /^f/i.test(String(v ?? '')) ? 'f' : '');
// texts already translated in one batch (a whole board page); boardLine takes them from here instead of asking again
const preSeen = new Map();
// 🕶 the card man writing in secret on the page being made, if any
let secNow = null;
// 🏷 the AI writes the men's names as their cards spell them (often in English); on screen each one shows under the name Fling shows for him
function menKo() {
    const d = data(false), m = new Map(), add = (en, ko) => { en = String(en ?? '').trim(); ko = String(ko ?? '').trim(); if (en.length > 1 && ko && en !== ko && /[A-Za-z]/.test(en)) m.set(en, ko); };
    for (const b of pack.bots ?? []) { const ko = b.ko?.name; if (ko) { add(b.name, ko); add(b.cardName, ko); } }
    if (d) for (const c of [...Object.values(d.people ?? {}), ...(d.deck ?? []), ...(d.passed ?? [])]) add(c.name, nm(c));
    return m;
}
const koMen = (t) => { let s = String(t ?? ''); if (!/[A-Za-z]/.test(s)) return s; for (const [en, ko] of [...menKo()].sort((a, b) => b[0].length - a[0].length)) s = s.replace(new RegExp(`(^|[^A-Za-z])${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'g'), (_, a) => a + ko); return s; };
const seenPre = async (t) => { const r = preSeen.get(t) ?? await seen(t), v0 = r?.v ?? r?.t; if (!v0) return r; const v = koMen(v0); return v === v0 ? r : { ...r, v }; };
// 🌐 a free translator turns forum slang into stiff textbook sentences; the AI translates a board page the way people really type
const KO_NET = 'natural Korean the way people really type on a Korean online community: casual 반말 or 음슴체, slang and shorthand (ㅋㅋ, ㄹㅇ, ㅅㅂ, ㅠㅠ) where the original is casual or crude, never stiff textbook Korean or a word-for-word rendering; dating-app words the way Korean users say them (매칭, 프사, 잠수, 읽씹, 썸, 첫만남, 남미새, 여미새)';
async function aiTr(list) {
    const mine = ctx().extensionSettings?.translate?.target_language, lang = mine && mine !== 'en' ? mine : 'ko', ko = /^ko/i.test(lang), out = [];
    for (let i = 0; i < list.length;) {
        let j = i, len = 0; while (j < list.length && (j === i || len + list[j].length < 9000)) len += list[j++].length + 6;
        const part = list.slice(i, j); i = j;
        const res = await ask('You translate posts from an online forum. Answer with JSON only, no other text.', `Translate each of these ${part.length} texts from the anonymous board of a dating app into ${ko ? KO_NET : `natural, casual ${lang} the way people type online, never stiff or word-for-word`}. Keep each one's meaning, tone, rudeness, jokes and length; keep names, handles, places, numbers, emojis and line breaks as they are.
JSON: {"out":[{"i": the text's number, "t": its translation}, … one for each text]}
Texts:
${part.map((t, k) => `${k}: ${JSON.stringify(t)}`).join('\n')}`);
        // matched by number, so a reply cut short by the preset still keeps the ones it finished; the rest go to the free translator
        const o = jsonOf(res), arr = Array.isArray(o?.out) ? o.out : [];
        for (const x of arr) { const k = Number(x?.i), v = String(x?.t ?? (typeof x === 'string' ? x : '')).trim(); if (Number.isInteger(k) && part[k] != null && v) out.push({ t: part[k], v }); }
    }
    return out;
}
async function preTranslate(o) {
    const all = []; const walk = (v, k) => { if (typeof v === 'string') { if ((k === 'text' || k === 'photo' || k === 'title' || k === 'line') && v.trim() && v.toLowerCase() !== 'null') all.push(k === 'photo' ? v.slice(0, 400) : v); } else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) walk(vv, Array.isArray(v) ? k : kk); };
    walk(o); if (!trOn() || !all.length) return;
    const uniq = [...new Set(all)];
    if (cfg().btr !== 'google') { try { for (const g of await aiTr(uniq)) preSeen.set(g.t, g); } catch (e) { if (String(e?.message ?? e).includes(STOP)) throw e; } }
    const rest = uniq.filter((t) => !preSeen.has(t)); if (!rest.length) return;
    const got = await seenMany(rest); for (const g of got) preSeen.set(g.t, g);
}
// each invented handle keeps the gem the AI gave it the first time, so "Diamond here" never sits beside a bronze gem
const TIER_SC = { hidden: -1, hide: -1, lock: -1, locked: -1, dia: 4.9, diamond: 4.9, gold: 4.5, silver: 4.1, bronze: 3.7, none: 3.0, stone: 3.0, grey: 3.0, gray: 3.0 };
function keepGem(who, tier) {
    const g = TIER_SC[String(tier ?? '').toLowerCase().trim()], d = data(false); if (!g || !d || !who || plainHandle(who)) return;
    d.hg ??= {}; if (d.hg[who] == null) { d.hg[who] = g; const ks = Object.keys(d.hg); if (ks.length > 400) for (const k of ks.slice(0, ks.length - 400)) delete d.hg[k]; }
}
async function boardLine(x, all, n = 3000) {
    const man = x.by && all.find((m) => m.name === String(x.by).trim()) ? String(x.by).trim() : '';
    const op = !man && x.open && typeof x.open === 'object' && String(x.open.name ?? '').trim() && String(x.open.name).toLowerCase() !== 'null' ? x.open : null;
    const who = man || (op ? String(op.name).trim().slice(0, 24) : String(x.who ?? '익명').slice(0, 24));
    if (!man) keepGem(who, x.tier);
    const ln = op && String(op.line ?? '').trim() && String(op.line).toLowerCase() !== 'null' ? await seenPre(String(op.line).trim().slice(0, 120)) : null;
    const ph = String(x.photo ?? '').trim(), photo = ph && ph.toLowerCase() !== 'null' ? { lookEn: ph.slice(0, 400), look: (await seenPre(ph.slice(0, 400))).v || ph.slice(0, 400) } : {};
    // 🕶 the one line a card man wrote in secret this time: only the first one counts
    const sec = !man && !op && x.secret === true && secNow && !secNow.used ? (secNow.used = true, { sec: secNow.c.id }) : {};
    return { who, sex: man ? 'm' : sexOf(x.sex), ...(man ? { pub: true, man } : op ? { pub: true, ...(ln ? { pl: ln } : {}) } : {}), ...sec, ...(await seenPre(String(x.text ?? '').slice(0, n))), ...photo, ...(x.at && String(x.at).trim() && String(x.at).toLowerCase() !== 'null' ? { to: String(x.at).slice(0, 24) } : {}) };
}
// 🎪 what the board is like this time; any number can be on at once
const BFUN = [
    ['fight', '🔥 키배', 'Comment sections often blow up into heated arguments and pile-ons: people take sides, quote each other and keep replying.'],
    ['tea', '🍵 썰 · 후기', 'Lots of long gossip and date stories told in detail — dates, hookups, ex drama — with comments begging for part two.'],
    ['spicy', '😈 19금', 'Many posts are explicit and horny: thirst posts, hookup stories, frank talk about what people want in bed (kept as explicit as the heat setting allows).'],
    ['confess', '💌 고백 · 짝사랑', 'Many confessions: crushes on someone they matched with, missed connections, regrets, love letters to strangers.'],
    ['snipe', '🕵️ 저격 · 폭로', 'Call-out posts: people expose and warn about particular users (red flags, cheating, fake photos, ghosting), and the comments dig for more.'],
    ['funny', '🤡 드립 · 병맛', 'Absurd, funny posts and comment chains of jokes, wordplay and running gags.'],
    ['advice', '🆘 고민 상담', 'Many posts ask for dating advice, and the comments give blunt, conflicting advice.'],
    ['poll', '📊 밸런스 게임', 'Some posts are polls or would-you-rather questions ("A vs B"), and the comments vote and argue.'],
    ['rate', '💯 얼평', 'Some users post a photo of themselves (described) asking to be rated, and the comments rate them bluntly out of 10.'],
    ['jadu', '🤫 자두 토크', 'Many posts come from users who are secretly taken (called "자두", plums, in Fling slang: married or in a relationship, dating on the side): alibis that worked or nearly failed, close calls with a partner checking the phone, guilt, thrill, tips for hiding the app, and other users judging, envying or egging them on.'],
    ['tier', '💎 티어 자랑', 'People brag about, show off or mock Fling tiers: Diamonds flex, Bronzes vent, everyone argues about whether tiers mean anything.'],
    ['ghost', '👻 잠수 · 읽씹', 'Ghosting everywhere: people vanish after great dates, leave others on read, come back months later with "hey stranger"; the board dissects every case.'],
    ['ex', '💔 전 애인 · 재회', 'Exes keep turning up: running into an ex on Fling, getting back together or regretting it, comparing new dates to old ones.'],
    ['cringe', '😬 흑역사 · 민망', 'Embarrassing date fails and cringe: wrong name, spilled drinks, awful openers, screenshots of the worst messages people got.'],
    ['drama', '🍿 막장 · 사이다', 'Wild drama and revenge: love triangles, getting caught, satisfying comebacks, people following along for updates.'],
    ['lonely', '🌧 새벽 감성 · 외로움', 'Late-night posts: lonely, drunk, sentimental, missing someone, wondering if they will ever find anyone; comments are softer at that hour.'],
    ['brag', '✨ 연애 자랑 · 성공담', 'Success stories and couples flexing: matches that turned into relationships, perfect dates, gifts, people leaving the app together.'],
    ['gender', '⚔️ 남녀 대전', 'Men vs women: the sexes argue about who has it harder on the app, double standards, what the other side always does wrong.'],
    ['wholesome', '🌷 훈훈 · 응원', 'A warm crowd: people cheer each other on, give gentle advice, congratulate, and pile kindness on anyone feeling low.'],
    ['newbie', '🐣 뉴비 · 기초 질문', 'Lots of newcomers asking basics — what to write, which photo, how tiers work, is it normal to… — and regulars teaching or teasing them.'],
    ['hookup', '🌙 번개 · 오늘 밤', 'Tonight-only energy: who is free now, last-minute meetups, bars and late plans, people looking for something quick and no strings.'],
    ['serious', '💍 진지한 연애 · 결혼', 'Marriage-minded users: talking about settling down, conditions, family, money, age, and whether a dating app can lead to marriage.'],
    ['money', '💸 돈 · 더치 · 조건', 'Money talk: who pays, splitting the bill, salaries and conditions, rich men, gold-diggers, sugar arrangements, cheap dates.'],
    ['looks', '📸 사진 · 외모 · 사기', 'Photos and looks: catfish and filters, profile pics roasted or praised, height lies, before-and-after, what really gets swipes.'],
    ['kink', '🔗 취향 고백', 'Frank talk about tastes and kinks: what people want, what they tried, what was too much, comments comparing notes (kept as explicit as the heat setting allows).'],
    ['local', '📍 동네 · 장소', 'Very local: date spots, bars and cafes around town, sightings of people from the app in the neighbourhood, where to go and where not to.'],
];
// 🏳️‍🌈 with orientations shown (연애 구도), the board can lean queer too
const BFUN_Q = [
    ['gay', '🏳️‍🌈 게이 · 남남', 'Many users are gay men looking for men: their dating stories, hookups, coming-out worries, who is out or discreet, men rating men; straight users are the minority in those threads.'],
    ['bi', '💜 양성애 · 바이', 'Many users are bisexual or questioning: dating both men and women, being told to pick a side, figuring it out, bi-friendly or bi-phobic matches.'],
];
const bfuns = () => (cfg().orient ? [...BFUN, ...BFUN_Q] : BFUN);
const BFUN_GROUPS = [['💬 이야기', ['tea', 'confess', 'ex', 'ghost', 'cringe', 'drama', 'lonely', 'brag']], ['🔥 커뮤 분위기', ['fight', 'snipe', 'funny', 'gender', 'wholesome', 'newbie', 'poll']], ['💘 만남 · 연애', ['hookup', 'serious', 'money', 'looks', 'rate', 'advice', 'local', 'tier']], ['😈 수위 · 비밀', ['spicy', 'kink', 'jadu']], ['🏳️‍🌈 지향', ['gay', 'bi']]];
const bfunGroups = () => { const all = bfuns(); return BFUN_GROUPS.map(([g, ks]) => [g, ks.map((k) => all.find((x) => x[0] === k)).filter(Boolean).map(([k, l]) => [k, l])]).filter(([, l]) => l.length); };
// the user picks it, so it has to show: most posts and threads are of these kinds, and each one turns up more than once
const BFUN_TAG = { tea: 'review', advice: 'help', jadu: 'jadu', spicy: '19', kink: '19', snipe: 'tea', confess: 'chat', fight: 'vent', gender: 'vent', ghost: 'review', drama: 'review', brag: 'review', cringe: 'review', newbie: 'q', lonely: 'chat', local: 'q' };
const bfunLine = () => {
    const on = bfuns().filter(([k]) => (cfg().bfun ?? []).includes(k) && !((k === 'spicy' || k === 'kink') && evOn('clean')));
    if (!on.length) return evLine();
    const tags = [...new Set(on.map(([k]) => BFUN_TAG[k]).filter(Boolean))];
    return [`THE BOARD'S MOOD RIGHT NOW — the user chose it, so it sets the board's main current and is plain on every page: ${on.map((x) => x[2]).join(' ')} It is the mainstream here, not the only thing: roughly two posts in three, and most comment threads, lean this way${on.length > 1 ? ', each of these moods turning up in several posts' : ''}; the rest is the usual mix of dating-app talk.${tags.length ? ` Label those posts with the matching tag (${tags.map((t) => `"${t}"`).join(', ')}).` : ''}${on.some(([k]) => k === 'poll') ? ' Balance-game posts carry a poll.' : ''}`, evLine()].filter(Boolean).join(' ');
};
// 🧲 끼리끼리: a post draws its own crowd — fellow 자두 under a 자두 post, fellow daters under a review, the horny under a 19 post — plus a few outsiders
const KIND_CROWD = { jadu: 'other 자두 — users who are married or in a relationship and seeing people on the side too: they relate, swap alibis and tips for hiding the app, confess their own close calls ("same, my husband almost saw…") and egg each other on', review: 'people with dates and matches of their own to compare, who swap their own stories', help: 'people who went through the same thing and say what they did', vent: 'people with the same grudge, piling on with their own', q: 'people who answer from their own experience', tea: 'people who matched, met or heard about the man, with what they know', 19: 'the openly horny regulars, matching the post\'s heat with their own', chat: 'the regulars who hang around for small talk' };
const kindLine = (tag) => (cfg().jaduCmt && KIND_CROWD[tag] ? ` Like attracts like on this board: most comments here come from ${KIND_CROWD[tag]}; only a few outsiders judge or lecture.` : '');
// 💎 how much the board wants the writer: my tier decides how many men write privately and how big the reaction is
const TIER_PULL = { stone: [0, 1], bronze: [0, 2], silver: [0, 3], gold: [1, 5], dia: [2, 8] };
const myTier = (d) => (d.judge ? gradeOf(d.judge.score)[1] : 'stone');
const noteCap = (d, open, photo) => { const [lo, hi] = TIER_PULL[myTier(d)], n = lo + Math.floor(Math.random() * (hi - lo + 1)); return open || photo ? n : Math.min(n, 2); };
const BY_RULE = (names) => `${FLIRT_RULE()} A comment or reply is anonymous by default ("by": null, an invented handle); now and then one is written openly by one of these men under his own name, so others can open his profile: "by": his exact name. Men on Fling: ${names}. ${OPEN_RULE}`;
// 💘 on a dating app the ones who hit on the user are the men; women there are company, not suitors
const FLIRT_RULE = () => `Flirting with ${myName()}, asking ${myName()} out, offering to meet up or sliding into their notes comes from men only; women on the board relate, compare notes, cheer, warn, roast or judge ${myName()}, and never hit on them.`;
// 🪪 everyone gets the same choices the user has: post openly under their own profile, or hide their tier behind a 🔒
const OPEN_RULE = `Ordinary users (men and women) can also post or comment openly under their own Fling profile instead of a handle — now and then, about one post in six and a comment here and there, mostly when they want to be found (showing off, looking for a date, a success story, defending themselves): give those "open": {"name": their first name, "line": a few words of their profile — age, job, what they want}; everyone else has "open": null. Most handles show their tier, but a few hide it ("tier": "hidden"): a 🔒 shows instead, and others tease them about it or assume it must be bad. In the comments people also dare each other to show their profile ("drop your profile", "prove it, open up"), and now and then someone does: that person's next comment is written openly. Showing a profile or staying anonymous is everyone's own business: it gets teased, never lectured.`;
// blind notes that arrive because of something I wrote on the board
// a generic handle (익명, ㅇㅇ, anon, 名無し…) can be anyone, so only a distinctive one counts as the same man
const plainHandle = (w) => /^\s*(익명|ㅇㅇ|ㅇㅇㅇ|anon|anonymous|名無し.*|匿名|unknown|guest)\s*$/i.test(String(w ?? ''));
const sameNote = (d, who) => (plainHandle(who) ? null : Object.values(d.notes ?? {}).filter((b) => !b.gone && b.who === who).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))[0] ?? null);
// threads that split before: one per distinctive handle, messages kept in order
function mergeNotes(d) {
    const by = {}; let n = 0;
    for (const b of Object.values(d.notes ?? {}).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) {
        if (b.gone || plainHandle(b.who) || b._t != null) continue;
        const k = b.who, a = by[k]; if (!a) { by[k] = b; continue; }
        a.msgs.push(...b.msgs); a.unread = (a.unread ?? 0) + (b.unread ?? 0); a.at = Math.max(a.at ?? 0, b.at ?? 0);
        if (b.post && !String(a.post ?? '').includes(cut(b.post, 80))) a.post = cut(`${a.post ?? ''} / then: ${cut(b.post, 300)}`, 900);
        for (const f of ['pub', 'hisPub', 'meOpen', 'him', 'core', 'hisCmt', 'hisPost', 'cmt', 'said', 'mine', 'hisName', 'hisLine']) if (a[f] == null && b[f] != null) a[f] = b[f];
        for (const p of d.board ?? []) for (const c of [...(p.comments ?? []), ...(p.comments ?? []).flatMap((x) => x.re ?? [])]) if (c.noted === b.id) c.noted = a.id;
        if (ui.note === b.id) ui.note = a.id;
        delete d.notes[b.id]; n++;
    }
    return n;
}
const stalkerIs = (d, who) => !!d.stalker && !d.stalker.off && who === d.stalker.h;
// 👀 he turns up under my posts now and then, and writes to me
const stalkerBoard = (d) => (d.stalker && !d.stalker.off && Math.random() < .5 ? `One of the commenters is "${d.stalker.h}", and he is very likely to send one of the notes too (his note does not count toward the limit). ${stalkerLine(d, 'board')} In public he keeps it to hints that only the writer would understand.` : '');
function notesIn(d, ns, post, pub, said = [], writer = null) {
    let n = 0;
    for (const [i, x] of ns.entries()) {
        const id = `n${Date.now().toString(36)}${i}${Math.floor(Math.random() * 99)}`, ph = String(x.photo ?? '').trim(), who = String(x.who ?? '익명').slice(0, 24);
        // a note from someone who is already on the board: he remembers what he wrote, and his comment carries the ✉️
        const his = (said ?? []).find((c) => c && !c.me && !c.man && c.who === who), wrote = writer && !writer.mine && writer.who === who ? writer : null;
        // the same handle is the same man: his new note lands in the thread we already have
        const old = sameNote(d, who);
        if (old) { if (old._t != null) continue; if (his) his.noted = old.id; if (!String(old.post ?? '').includes(cut(post, 80))) old.post = cut(`${old.post ?? ''} / then: ${cut(post, 300)}`, 900); if (his) old.hisCmt = cut(his.t, 400); old._ph = ph && ph.toLowerCase() !== 'null' ? ph : ''; old._art = x.art; old._t = String(x.text); old.at = Date.now(); n++; continue; }
        if (his) his.noted = id;
        d.notes ??= {}; d.notes[id] = { id, who, post: cut(post, 600), mine: true, myH: myHandle(d), ...(altOf(d, who) ? { core: altCore(altOf(d, who)) } : {}), ...(stalkerIs(d, who) ? { stalk: true, core: d.stalker.core } : {}), ...(pub ? { pub: true } : {}), ...(his ? { hisCmt: cut(his.t, 400) } : {}), ...(wrote ? { hisPost: cut(wrote.t, 600) } : {}), msgs: [], ask: '', unread: 0, at: Date.now(), _ph: ph && ph.toLowerCase() !== 'null' ? ph : '', _art: x.art, _t: String(x.text) };
        n++;
    }
    return n;
}
async function notesFill(d) {
    for (const b of Object.values(d.notes ?? {})) {
        if (b._t == null) continue;
        const was = b.msgs.length;
        b.msgs.push(await seen(b._t.slice(0, 3000)));
        if (b._ph) b.msgs.push(snap({ kind: 'photo', t: aiText('photo', b._ph.slice(0, 600)), v: (await tr(b._ph)) || b._ph }, b._art));
        b.unread = (b.unread ?? 0) + b.msgs.length - was; delete b._t; delete b._ph; delete b._art;
    }
}
// 📋 the anonymous board: what Fling's users say when nobody knows who is talking
const BOARD_SYS = 'You write the anonymous board of the dating app Fling inside a story world. Answer with JSON only, no other text.';
// the board page's prompt: used for every new page, and once by ⚡ 플링 세팅 for the first page every chat starts from
function boardPrompt(d, { first, many, all, hot, ev, sc, mem, askable, rank = true }) {
    const u = myName();
    const text = `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
The board is where Fling's users post without names: confessions, rants about bad dates and ghosting, bragging, thirst, warnings about particular men, questions nobody should ask, drunk posts, petty fights in the comments. Nobody is polite because nobody is named. Every post sounds like a different person.
${boardVoice()} Comments under posts are mostly one-liners.
${BOARD_MIX}${first ? `
The user is opening the board for the first time, but it is an old, busy board: these posts went up over the last day or so, a few of them already popular, and the regulars clearly know each other and the board's running jokes.` : ''}
Men on Fling lately, whose cards everyone has been swiping on: ${list(hot)}.${rank && ranking(d).length ? ` Fling's weekly popularity ranking, which the board loves to argue about (rigged, deserved, who they matched): ${ranking(d).slice(0, 5).map((x) => `#${x.n} ${x.en}`).join(', ')}.` : ''} Only one or two posts are about one of them by name — gushing over a hot one, a date that went well or badly, a warning, a sighting around town, a fight in the comments over who saw him first — written by other users who matched or met him. All the other posts are about people who are not on that list at all (unnamed dates, exes, strangers, the writers themselves) and about life on the app in general. No post ever mentions ${u}.${d.stalker && !d.stalker.off && Math.random() < .3 ? ` One post this time may be by "${d.stalker.h}", a man who has latched onto someone on Fling: a creepy post about a person he is "keeping an eye on", never naming them${storyPeek(4) ? `, but echoing a detail or two that only ${u} would recognize from their own life lately:\n${storyPeek(4)}\n` : '. '}` : ''}
At most one post, and often none, is written openly by one of those men himself, under his own name (bragging, venting, asking for advice, looking for someone): give it "by": his exact name; every other post has "by": null and an invented handle.
${mem.length ? `What has been on the board lately — everyone here has read it, best posts and team notices most of all (never repeat a post; some new posts and comments may follow up on these, quote them, argue about them, mock or defend their writers, post an update, or say what happened next):\n${boardMemN(mem)}` : 'The board was quiet until now.'}
Regulars use every tool the board has, the way people on a real board do: ${mem.length ? `now and then a post quotes one of those earlier posts to answer, mock or build on it ("ref": {"p": its P-number, "kind": "quote"}), and now and then the writer of one of them comes back under the same handle with an update or a Part 2 ("ref": {"p": its P-number, "kind": "part"}); every other post has "ref": null. ` : ''}${all.length ? 'Now and then a post is an "Any tea?" asking whether anyone knows one of the men on Fling: "tag": "tea", "tea": his exact name (else "tea": null); comments under it that tell something about him carry "flag": "red" or "green". ' : ''}Comments point at earlier comments with >>number, quote a line back, tag someone with @handle, and now and then carry a photo ("photo": what it shows, else null).${cfg().jaduCmt ? ' Like attracts like: each post\'s comments come mostly from people it draws — fellow 자두 under a "jadu" post, people with their own dates under a review, the same grudge under a vent, the horny under a 19 post — plus a few outsiders who judge.' : ''}
${ev ? `This time Fling's own team has a notice up${first ? ', which also welcomes new members' : ''}. It announces this event, live from now for one day: ${EVENTS[ev][1]} Written in the app's slightly corporate voice. Users roast it, joke about it, plan around it or take it seriously in its comments.` : 'There is no new team notice this time: "notice" is null.'}${sc ? `
One post or comment this time is secretly written by ${sc.name}${sc.age ? `, ${sc.age}` : ''}${sc.job ? `, ${sc.job}` : ''} (his Fling card: "${cut(sc.bio, 80)}"), a man people have been swiping on, under an invented handle${sc.alt?.h ? ` — the same one he used before, "${sc.alt.h}"` : ''} that does not give his name away. He writes as himself, about his own dates and life, but nobody can tell it is him. Mark that one post or comment "secret": true; nothing else has it.` : ''}
Both men and women post here. Mix the voices: about half the posts are written by men and half by women, and the comments are mixed the same way; the men write about the people they met, their own blunders, what they want and what they cannot stand, just as bluntly as the women do. Mark every post and comment with the writer's sex. ${BY_RULE(all.map((m) => m.name).join(', ') || 'none yet')}
${bfunLine()}
Write ${many} new posts in ${outLang()}, each under an invented handle, with likes (0-99). ${!bC() ? 'Posts get no comments this time.' : cfg().cmtOpen ? `A post may come with a photo ("photo": what it shows; most have null). Give each post "n": how many comments it has gathered in total (0 to ${bC()}, lopsided as above), and in "comments" only its top one or two (none if n is 0); the rest load when someone opens the post. A top comment may have a reply or two under it.` : `A post may come with a photo ("photo": what it shows; most have null). Each post has none to ${bC()} comments from other handles, lopsided as above (a hot post gets the most, a dull one few or none), and a comment may have replies under it where people argue, joke or answer each other; "n" is just the number of comments you wrote. Do not skimp on comments: across the page write about ${Math.max(many, Math.round(many * bC() / 3))} comments and replies in all, most of them piled under the two or three hottest posts.`}
Each post has a "title": the headline it shows under in the list, the way this board's users title posts (short, blunt, often lowercase or clickbaity, sometimes the whole post is the title and the text only adds a line); then "text", the body. Each post has a "tag" the way boards label posts: ${BTAGS.map((x) => `"${x[0]}" (${x[2]})`).join(', ')}; most are chat, review, q, help or vent. Now and then a post carries a poll: "poll": {"options":[two to four short answers],"votes":[how many picked each]}; otherwise null.${askable ? `
Someone may also have sent the user (${meOnBoard(d)}) a question through their anonymous Ask box, prompted by what they posted: nosy, flirty, rude, sweet or unhinged, one line in ${outLang()} — about one time in three; otherwise "ask" is null.` : ''}`;
    const json = `{"notice":null or {"text":"","comments":[{"who":"","by":null,"open":null,"sex":"m|f","tier":"","text":""}]},${askable ? '"ask":null,' : ''}"posts":[{"who":"","by":null,"open":null,"sex":"m|f","tier":"","tag":"chat","title":"","text":"","photo":null,"poll":null,"tea":null,"ref":null,"likes":0,"n":0,"comments":[{"who":"","by":null,"open":null,"sex":"m|f","tier":"","text":"","photo":null,"flag":null,"replies":[{"who":"","by":null,"open":null,"sex":"m|f","tier":"","at":null,"text":""}]}]}]}`;
    return { text, json };
}
async function boardMore() {
    const d = data(); if (!d || busy('board')) return;
    const job = begin('board'), cid = here(); render();
    try {
        // the men everyone on Fling has been seeing: anyone who turned up as a card, the best-rated first; a few are the ones I talk to
        const all = menOnFling(d), hot = hotList(all);
        // ⚡ a chat's very first page comes from the one 플링 세팅 made for every chat: no call
        const seed = !d.board.some((b) => !b.mine) && !(d.boardLog ?? []).length ? seedFor() : null;
        // 🎉 the team posts a notice the first time, and now and then after that when no event is running; it always carries a real event
        const evs = Object.keys(EVENTS).filter((k) => k !== d.ev?.k), ev = seed ? (EVENTS[seed.ev] ? seed.ev : null) : (!d.board.some((b) => !b.mine) && !(d.boardLog ?? []).length) || (!evOn(null, d) && !d.board.some((b) => b.notice && now(d) - (b.at ?? 0) < DAY) && Math.random() < .3) ? evs[Math.floor(Math.random() * evs.length)] : null;
        // 🕶 now and then a man I have seen as a card writes under a handle; nobody can tell, until a blind note or the Midnight Card gives him away
        const secs = [...d.deck, ...(d.passed ?? [])].filter((c) => c.name && !d.people[c.id]), sc = !seed && secs.length && Math.random() < .4 ? secs[Math.floor(Math.random() * secs.length)] : null;
        secNow = sc ? { c: sc, used: false } : null;
        // the first time, the board is already an old, busy place: more posts, spread over the last day, with the team's notice up
        const askable = !seed && ([...d.board, ...(d.boardLog ?? [])].some((b) => b.mine && !b.pub) || d.board.some((b) => (b.comments ?? []).some((c) => c.me && !c.pub))), first = !d.board.some((b) => !b.mine) && !(d.boardLog ?? []).length, many = first ? Math.max(12, clamp(Number(cfg().boardN) || 8, 3, 15)) : clamp(Number(cfg().boardN) || 8, 3, 15);
        const mem = seed ? [] : memPosts(d);
        let o;
        if (seed) { o = JSON.parse(JSON.stringify(seed.o)); for (const [t, v] of seed.tr ?? []) preSeen.set(t, { t, v }); }
        else {
            const bp = boardPrompt(d, { first, many, all, hot, ev, sc, mem, askable });
            const res = await ask(BOARD_SYS, `${bp.text}\nJSON: ${bp.json}`, noteFor('board'));
            still(cid); o = jsonOf(res); await preTranslate(o);
        }
        const fresh = [];
        const arr = (v, n) => (Array.isArray(v) ? v : []).filter((y) => y?.text || y?.photo).slice(0, n);
        const made = await Promise.all(arr(o?.posts, 15).map(async (x) => {
            // 🍵 an "Any tea?" about a man on Fling: his comments carry 🚩 / 💚
            const teaM = x.tea && String(x.tea).toLowerCase() !== 'null' ? all.find((m) => m.name === String(x.tea).trim()) : null;
            const flagOf = (c, line) => { if (teaM && /^(red|green)$/i.test(String(c.flag ?? ''))) line.flag = String(c.flag).toLowerCase()[0]; return line; };
            const cs = await Promise.all(arr(x.comments, cfg().cmtOpen ? Math.min(bC(), 3) : bC()).map(async (c) => { const re = await Promise.all(arr(c.replies, cfg().cmtOpen ? 3 : 4).map((r) => boardLine(r, all))); return { ...flagOf(c, await boardLine(c, all)), ...(re.length ? { re } : {}) }; })), cn = cfg().cmtOpen ? clamp(Math.round(Number(x.n)) || 0, 0, bC()) : 0;
            const base = await boardLine(x, all, 6000);
            // ❝ a quote of an earlier post, or 📎 its writer's own Part 2 (only under the same handle)
            const rp = x.ref && typeof x.ref === 'object' ? mem[Number(String(x.ref.p ?? '').replace(/\D/g, '')) - 1] : null;
            const ref = rp && !rp.notice ? { ref: { pid: rp.id, kind: x.ref.kind === 'part' && !rp.mine && rp.who === base.who ? 'part' : 'quote', who: whoOf(rp, d), t: cut(rp.t, 200), v: cut(sh(rp), 200) } } : {};
            const tea = teaM ? { tea: { name: teaM.name }, flags: { r: cs.filter((c) => c.flag === 'r').length, g: cs.filter((c) => c.flag === 'g').length }, tag: 'tea' } : {};
            return { ...base, ...ref, likes: clamp(Math.round(Number(x.likes)) || 0, 0, 99), comments: cs, ...(cn > cs.length ? { cn } : {}), ...(tagOf(x.tag) ? { tag: tagOf(x.tag) } : {}), ...tea, ...(String(x.title ?? '').trim() && String(x.title).toLowerCase() !== 'null' ? { title: await seenPre(String(x.title).trim().slice(0, 120)) } : {}), ...(await (async () => { const op = (Array.isArray(x.poll?.options) ? x.poll.options : []).map((v) => String(v ?? '').trim()).filter(Boolean).slice(0, 4); if (op.length < 2) return {}; const v = await Promise.all(op.map(async (t) => (await seenPre(t)).v || t)); return { poll: { o: op, v, n: op.map((_, i) => clamp(Math.round(Number(x.poll.votes?.[i])) || 0, 0, 999)), my: null } }; })()) };
        }));
        // the new posts went up over the last while, newest first
        let age = 0; made.forEach((x, i) => { age += first ? rnd(15, 150) : rnd(2, 40); fresh.push({ id: `${Date.now().toString(36)}${i}`, at: now(d) - Math.round(age * MIN), unread: true, ...x }); });
        // a new page always lands on top of 🆕: lift it above the newest post already there (Fling's clock moves on with it)
        const top0 = Math.max(0, ...d.board.filter((b) => !b.notice).map((b) => b.at ?? 0)), lowest = fresh.length ? fresh[fresh.length - 1].at : 0;
        if (fresh.length && lowest <= top0) { const lift = top0 - lowest + MIN; for (const f of fresh) f.at += lift; if (cfg().clock !== 'real') d.clock = Math.max(now(d), fresh[0].at); }
        if (!fresh.length) throw new Error('새 글이 없어요');
        // 🕶 the card man's secret handle: he keeps it, and his own chat knows what he wrote under it
        if (sc) { const all2 = [...fresh, ...fresh.flatMap((p) => [...(p.comments ?? []), ...(p.comments ?? []).flatMap((c) => c.re ?? [])])], x = all2.find((y) => y.sec === sc.id); if (x && !plainHandle(x.who)) sc.alt = { h: x.who, t: cut(x.t, 400) }; }
        // the team's notice, if one came: it replaces the old one and stays pinned on top
        if (o?.notice?.text && ev) { const nc = await Promise.all(arr(o.notice.comments, 6).map((c) => boardLine(c, all))); const nid = `${Date.now().toString(36)}n`; fresh.unshift({ id: nid, at: now(d), who: 'Fling 운영팀', notice: true, ...(ev ? { ev } : {}), ...(await seenPre(String(o.notice.text).slice(0, 3000))), likes: Math.round(rnd(5, 60)), comments: nc }); d.board = d.board.filter((b) => !b.notice); if (ev) { d.ev = { k: ev, until: now(d) + DAY, pid: nid }; toast(`🎉 운영팀 이벤트: ${EVENTS[ev][0]} (하루)`); } }
        // new posts come in; what I hearted, my own, the best and the notice stay on screen; the rest goes to the board's memory
        const keep = (b) => b.saved || b.mine || b.best || b.notice, gone = d.board.filter((b) => !keep(b));
        d.boardLog = [...gone.map(logPost), ...(d.boardLog ?? [])].slice(0, 40);
        d.board = [...fresh, ...d.board.filter(keep)].slice(0, 60); bestUp(d);
        // 🍵 someone I know turned up in a post; ❓ a question came to my Ask box
        const mineMen = Object.values(d.people).filter((p) => p.status !== 'gone' && p.name);
        // one 🔔 per man, and one toast for the whole page
        const told = new Set(); for (const f of fresh) { const hit = mineMen.find((p) => (f.t ?? '').includes(p.name)); if (hit && !f.notice && !told.has(hit.id)) { told.add(hit.id); bnote(d, `🍵 게시판에 ${nm(hit)} 얘기가 올라왔어요`, { pid: f.id }); } }
        if (told.size) toast(told.size > 1 ? `🍵 게시판에 내가 아는 사람 얘기가 ${told.size}개 올라왔어요` : `🍵 게시판에 ${nm(d.people[[...told][0]])} 얘기가 올라왔어요`);
        if (askable && typeof o?.ask === 'string' && o.ask.trim() && o.ask.toLowerCase() !== 'null') { const q = await seen(o.ask.slice(0, 400)); bnote(d, '❓ 익명 질문이 왔어요', { ask: q.t, ...(q.v ? { v: q.v } : {}) }); toast('❓ 익명 질문함에 질문이 왔어요'); }
    } catch (e) { toast(`못 불러왔어요: ${e?.message ?? e}`); }
    secNow = null; preSeen.clear(); done('board', job); if (here() === cid) save(); render();
    // with comments-on-open off, comments come with the new page; a separate follow-up call happens at most once a Fling day, for one long-waiting post of mine
    if (!cfg().cmtOpen && here() === cid && d.followDay !== dayOf(d)) { const w = d.board.filter((p) => p.mine && stale(p, d) && !busy(`c:${p.id}`)).sort((a, b) => (a.act ?? a.at ?? 0) - (b.act ?? b.at ?? 0))[0]; if (w) { d.followDay = dayOf(d); boardFollow(w.id); } }
}
// my own post: anonymous under my board ID, or open under my Fling name; likes and comments pay a few rubies
// o: { tag, poll: [options], tea: a man's name, ref: { pid, kind }, ask: notification id of a question I am answering }
async function post(text, pub = false, o = {}) {
    const d = data(), t = String(text ?? '').trim(), img = ui.bPic || '', look = String(ui.bLook ?? '').trim().slice(0, 300), ph = !!(img || ui.bPh), draw = ph && !img && ui.bDraw && apHas(), hasPh = !!(img || (ph && look));
    const teaMan = o.tea ? menOnFling(d).find((m) => m.name === o.tea) : null, ref = o.ref ? d.board.find((x) => x.id === o.ref.pid) : null, asked = o.ask ? d.bnoti?.find((n) => n.id === o.ask) : null;
    const poll = (o.poll ?? []).map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 4);
    if (!d || (!t && !hasPh && !teaMan && poll.length < 2) || busy('post')) return false; if (draw && !look) { toast('어떤 사진을 그릴지 적어 주세요'); return false; }
    let seenB = '';
    if (img) { if (busy('see')) return false; const sj = begin('see'); render(); seenB = await seeNow(img); done('see', sj); if (!look && !seenB) seenB = 'a photo (what it shows was not described)'; }
    const job = begin('post'), cid = here(); let ok = false; render();
    try {
        const m = t ? await mine(t) : { t: '', v: '' }, capEn = hasPh && look ? (trOn() ? await tr(look, 'en') : '') || await toEn(look) || look : '', lookEn = img ? photoEn(seenB, capEn) : capEn;
        // the title and poll answers go to the AI the same way my post does: in the chat's language, English only when the chat is English
        const titleEn = o.title ? (await myEn(o.title)) || o.title : '';
        const pollEn = poll.length >= 2 ? await Promise.all(poll.map(async (x) => (await myEn(x)) || x)) : [];
        const said = `${titleEn ? `titled "${titleEn}": ` : ''}"${m.t}"${hasPh ? ` with a photo attached (${lookEn})` : ''}`, cap = noteCap(d, pub, hasPh), myC = Math.max(1, Math.min(bC() || 1, 8)), tr0 = myTier(d);
        const scale = { dia: 'a Diamond draws a crowd — many likes, comments fawning, envious or trying their luck', gold: 'a Gold gets plenty of attention and a few bold ones', silver: 'a Silver gets a normal, mixed reaction', bronze: 'a Bronze gets little attention and some blunt or dismissive comments', stone: 'a grey fail gem gets cold, dismissive or mocking comments, and people needle them about the review' }[tr0];
        const pull = pub ? `The writer's tier gem: ${d.judge ? tierWord(d.judge.score) : 'the grey fail gem (never reviewed)'}, shown beside their name and on their profile: ${scale}.` : `The writer posts as ${meOnBoard(d)}. ${d.gemHide ? 'With the gem hidden, people judge the post itself and pester them about the lock.' : `Reactions lean on that gem, though without a name or photo the words still count most: ${scale}.`}${hasPh && !d.gemHide ? ' If the photo shows the writer, they look about as attractive as that tier suggests.' : ''}`;
        const extra = [
            o.tag ? `It is tagged "${BTAGS.find((x) => x[0] === o.tag)?.[2]}".${kindLine(o.tag)}` : '',
            ref ? (o.ref.kind === 'part' ? `It is part 2 of their earlier post: "${cut(ref.t, 500)}" — people who were there come back for the update, and some ask for part 3.` : `It quotes another post by "${ref.man || ref.who}": "${cut(ref.t, 400)}" — comments react to both, and that writer may turn up.`) : '',
            asked ? `It answers a question someone sent anonymously to the writer's Ask box: "${asked.ask}" — people react to the question and to the answer, and guess who sent it.` : '',
            teaMan ? `It is an "Any tea?" post asking whether anyone knows ${teaMan.name}${teaMan.age ? `, ${teaMan.age}` : ''}${teaMan.job ? `, ${teaMan.job}` : ''} (who he really is: ${cut(teaMan.core, 300)}). Commenters who matched, dated, worked with or only heard of him answer: stories that fit who he really is, mixed with hearsay, jealousy and some that are plainly wrong; each such comment carries "flag": "red" (a warning) or "green" (vouching) or null.` : '',
            stalkerBoard(d),
            pollEn.length ? `It has a poll: ${pollEn.map((x, i) => `${i + 1}. ${x}`).join(' / ')}; give "votes": how many readers picked each, in that order, and some comments say what they picked.` : '',
        ].filter(Boolean).join(' ');
        const res = await ask('You write the reactions to a post on the anonymous board of the dating app Fling. Answer with JSON only, no other text.', `Setting: ${worldOr(d)}
${pub ? `${myName()} posted this openly under their own Fling profile (${meLine(d)}): ${said}
Other users, men and women both, react under invented handles; they all see who wrote it and may react to ${myName()} as a person: men may flirt, anyone may judge. Posting openly is an ordinary, free choice on Fling: nobody tells ${myName()} to hide the profile, go anonymous or be careful, and nobody makes them feel watched for it; a newcomer saying hello gets welcomed, asked about themselves, lightly teased, and men may slide into their notes.` : `Someone posted this under the handle "${myHandle(d)}": ${said}
Other users, men and women both, react under invented handles; they do not know who is behind the handle.`} ${extra} Mark each comment with the writer's sex. ${pull} ${bfunLine()}${boardMem(d, 8) ? `\nThe board lately, which these users have read too:\n${boardMem(d, 8)}\n` : ''} Reactions are honest: a dull post gets little, a good one more; a photo gets reactions to what it shows; comments tease, joke, agree, ask something nosy, pile on or are rude, and only now and then one flirts. ${boardVoice()} Write comments in ${outLang()}. ${BY_RULE(menOnFling(d).map((x) => x.name).join(', ') || 'none yet')}
${sexSeen(d) === 'a man' ? 'The writer is a man: only men who are into men send him notes or flirt; the rest just react. ' : ''}Men who read it may want to talk to the writer privately and send blind notes: from none up to ${cap} this time${cap ? `, never more. A note mostly comes from one of the men who commented above (use his exact handle: he writes privately what he would not say in public, and remembers his comment), now and then from a man who only lurked. How many of those actually write depends on the post itself: a dull or plain post gets none or one even from a Diamond; a funny, flirty or vulnerable one more; a post with an attractive photo of the writer the most. Each is from a different man with his own approach (a one-line hi, a flirt, a crude line, a question about the photo, a photo of his own)` : ' — nobody writes this time'}. Each note${pub ? `; he has looked at ${myName()}'s profile, so his note reacts to the post and the profile and never asks what the profile already shows (age, job, looks and so on); his own identity stays hidden` : ''}: {"who": his handle, "text": his first note — one short line, the way a stranger really opens a DM — in ${outLang()}, "photo": null or what a photo he attaches shows${apOn() ? `, "art": null or ${ART_JSON}` : ''}}.${apOn() ? ` ${ART_RULE}` : ''}
JSON: {"likes":0-40,"comments":[{"who":"an invented handle","by":null,"sex":"m|f","tier":"","text":"","photo":null${teaMan ? ',"flag":null' : ''}}] (none to ${myC}; "photo" is null, or now and then what a photo a commenter attaches shows)${pollEn.length ? ',"votes":[]' : ''},"notes":[]}`, noteFor('board'));
        still(cid); const o2 = jsonOf(res), likes = clamp(Math.round(Number(o2?.likes)) || 0, 0, 40), cs = [];
        const men = menOnFling(d), raw = (Array.isArray(o2?.comments) ? o2.comments : []).filter((c) => c?.text || c?.photo).slice(0, myC); await preTranslate(raw);
        cs.push(...await Promise.all(raw.map(async (c) => ({ ...(await boardLine(c, men)), ...(teaMan && /^(red|green)$/i.test(String(c.flag ?? '')) ? { flag: String(c.flag).toLowerCase()[0] } : {}) }))));
        const got = rb(Math.min(15, Math.floor(likes / 5) + cs.length));
        const bp = { id: `${Date.now().toString(36)}m`, at: now(d), who: pub ? myName() : myHandle(d), sex: mySex(d), ...(pub ? { pub: true } : {}), t: m.t, v: m.v, ...(hasPh ? { look, lookEn, ...(img ? { img } : {}) } : {}), likes, comments: cs, mine: true, ruby: got,
            ...(o.tag ? { tag: o.tag } : {}), ...(o.title ? { title: { t: titleEn || o.title, v: o.title } } : {}), ...(ref ? { ref: { pid: ref.id, kind: o.ref.kind, who: whoOf(ref, d), t: cut(ref.t, 200), v: cut(sh(ref), 200) } } : {}), ...(asked ? { ask: asked.ask, askV: asked.v } : {}),
            ...(teaMan ? { tea: { name: teaMan.name }, flags: { r: cs.filter((c) => c.flag === 'r').length, g: cs.filter((c) => c.flag === 'g').length } } : {}),
            ...(pollEn.length ? { poll: { o: pollEn, v: poll, n: pollEn.map((_, i) => clamp(Math.round(Number(o2?.votes?.[i])) || 0, 0, 999)), my: null } } : {}) };
        if (draw) myDraw(bp, capEn || look); d.board.unshift(bp); if (draw) apGo(bp); ui.bPic = ''; ui.bLook = ''; ui.bPh = false; ui.bDraw = false; d.board = d.board.slice(0, 60); d.rubies += got; bestUp(d);
        if (asked) asked.done = true;
        if (got) toast(`◆ 루비 ${got}개가 들어왔어요`);
        const ns0 = (Array.isArray(o2?.notes) ? o2.notes : o2?.note ? [o2.note] : []).filter((x) => x?.text), ns = [...ns0.filter((x) => stalkerIs(d, String(x.who ?? ''))).slice(0, 1), ...ns0.filter((x) => !stalkerIs(d, String(x.who ?? ''))).slice(0, cap)];
        notesIn(d, ns, `${m.t}${hasPh ? ` [photo: ${lookEn}]` : ''}`, pub, bp.comments); await notesFill(d);
        if (ns.length) { toast(ns.length > 1 ? `✉️ 익명 쪽지가 ${ns.length}통 왔어요` : '✉️ 익명 쪽지가 왔어요'); }
        ok = true;
    } catch (e) { toast(`못 올렸어요: ${e?.message ?? e}. 쓴 글은 ✏️에 남아 있어요`); }
    preSeen.clear(); done('post', job); if (here() === cid) save(); render(); badge();
    return ok;
}
// ✏️ the compose screen's 올리기: the post goes up in the background, the screen goes back to the list
function bcPost() {
    const d = data(); if (!d) return; if (busy('post')) return toast('반응을 기다리는 중이에요');
    const box = $('fate')?.querySelector('[data-bct]'); if (box) ui.bcT = box.value;
    const text = String(ui.bcT ?? ''), o = { title: String(ui.bcTitle ?? '').trim().slice(0, 80), tag: ui.bcTag || '', poll: ui.bcPoll ?? [], tea: ui.bcTea || '', ref: ui.bcRef, ask: ui.bcAsk };
    if (!text.trim() && !(ui.bPic || (ui.bPh && String(ui.bLook ?? '').trim())) && !o.tea && (o.poll ?? []).filter((x) => String(x).trim()).length < 2) return toast(ui.bcTea === '' ? '누구 얘기인지 골라 주세요' : '글을 적어 주세요');
    ui.bc = false; ui.post = ''; ui.btab = 'new'; ui.bY = 0; render();
    post(text, !!ui.pub, o).then((ok) => { if (ok) { ui.bcT = ''; ui.bcTitle = ''; ui.bcTag = ''; ui.bcPoll = null; ui.bcTea = null; ui.bcRef = null; ui.bcAsk = null; render(); } });
}
// 💬 a post that sat for a while: when I open it again, the thread has gone on without me — people answered each other, the writer came back, a newcomer piled in
// 💬 a post shows only its top comments at first; the rest of its comment section is written the first time someone opens it
async function boardFill(pid) {
    const d = data(), p = d?.board?.find((x) => x.id === pid); if (!p || !(cnt(p) > p.comments.length) || busy(`c:${pid}`)) return;
    const job = begin(`c:${pid}`), cid = here(); render();
    try {
        const men = menOnFling(d), want = clamp(cnt(p) - p.comments.length, 1, 15), ph = (x) => (x.lookEn || x.look ? ` [photo: ${cut(x.lookEn || x.look, 120)}]` : '');
        const me = `"${myHandle(d)}" (the user)`, top = p.comments.map((x, i) => `#${i + 1} ${x.me ? (x.pub ? myName() : oldMe(x, d) ? `"${x.who}"` : me) : x.who}${gemEn(x, d)}: ${cut(x.t, 300)}${ph(x)}${(x.re ?? []).map((r) => `\n    reply — ${r.me ? (r.pub ? myName() : oldMe(r, d) ? `"${r.who}"` : me) : r.who}${gemEn(r, d)}${r.to ? ` (to @${r.to})` : ''}: ${cut(r.t, 200)}${ph(r)}`).join('')}`).join('\n') || '(none)';
        const res = await ask('You write the comment section of a post on the anonymous board of the dating app Fling. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
The post${p.man ? ` by ${p.man}, openly` : ` by "${p.who}"`}${gemEn(p, d, p)}: "${cut(p.t, 1500)}"${ph(p)} — ${score(p)} likes${p.best ? ', one of the best posts right now' : ''}
Top comments, already shown (#index):
${top}

Write the other ${want} comments it gathered, in ${outLang()}, in the order they came: users of both sexes reacting to the post and to each other. Most are one-liners; some get replies where people argue, joke, pile on or answer, and the writer "${p.who}" may come back to answer. Do not repeat what the top comments said. A reply may answer another reply: "at" is the handle it answers, else null. Now and then someone points at an earlier comment with >>number. Mark each with the writer's sex. ${BY_RULE(men.map((x) => x.name).join(', ') || 'none yet')} ${boardVoice()} ${bfunLine()}${kindLine(p.tag)}${p.tea ? ` It is an "Any tea?" post about ${p.tea.name}: a comment that tells something about him carries "flag": "red" or "green", else null.` : ''}${boardMem(d, 6) ? `\nThe board lately, which everyone here has read:\n${boardMem(d, 6)}` : ''}
JSON: {"comments":[{"who":"","by":null,"sex":"m|f","tier":"","text":"","photo":null,${p.tea ? '"flag":null,' : ''}"replies":[{"who":"","by":null,"sex":"m|f","tier":"","at":null,"text":""}]}]}`, noteFor('board'));
        still(cid); const o = jsonOf(res), list = (Array.isArray(o?.comments) ? o.comments : []).filter((x) => x?.text || x?.photo).slice(0, want); await preTranslate(list);
        if (!list.length) throw new Error('empty');
        for (const x of list) { const re = await Promise.all((Array.isArray(x.replies) ? x.replies : []).filter((r) => r?.text).slice(0, 4).map((r) => boardLine(r, men))); const line = await boardLine(x, men); if (p.tea && /^(red|green)$/i.test(String(x.flag ?? ''))) { line.flag = String(x.flag).toLowerCase()[0]; p.flags ??= { r: 0, g: 0 }; p.flags[line.flag] = (p.flags[line.flag] ?? 0) + 1; } p.comments.push({ ...line, ...(re.length ? { re } : {}) }); }
        delete p.cn; p.act = now(d); bestUp(d); preSeen.clear();
    } catch (e) { /* the count stays, so opening it again tries again */ }
    done(`c:${pid}`, job); if (here() === cid) save(); render();
}
// a kept post (mine, saved or best) that has sat a while: time for the thread to move on
const stale = (p, d) => !p.notice && (p.mine || p.saved || p.best) && now(d) - (p.act ?? p.at ?? 0) >= 40 * MIN;
async function boardFollow(pid) {
    const d = data(), p = d?.board?.find((x) => x.id === pid); if (!p || busy(`c:${pid}`)) return;
    const job = begin(`c:${pid}`), cid = here(); p.act = now(d); render();
    try {
        const u = myName(), men = menOnFling(d), who = (x) => (x.me ? (x.pub ? u : oldMe(x, d) ? `"${x.who}"` : `"${myHandle(d)}" (the user)`) : x.who), ph = (x) => (x.lookEn || x.look ? ` [photo: ${cut(x.lookEn || x.look, 120)}]` : '');
        const thread = p.comments.map((x, i) => `#${i + 1} ${who(x)}${gemEn(x, d)}: ${cut(x.t, 300)}${ph(x)}${(x.re ?? []).map((r) => `\n    reply — ${who(r)}${gemEn(r, d)}${r.to ? ` (to @${r.to})` : ''}: ${cut(r.t, 200)}${ph(r)}`).join('')}`).join('\n') || '(no comments yet)';
        const cap = p.mine ? Math.min(3, noteCap(d, !!p.pub, !!(p.img || p.look))) : 0;
        const res = await ask('You continue the comment thread of a post on the anonymous board of the dating app Fling. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
The post${p.mine ? (p.pub ? `, written openly by ${u} under their own Fling profile (${meLine(d)})` : ', written anonymously by the user') : p.man ? ` by ${p.man}, openly` : ` by "${p.who}"`}${gemEn(p, d, p)}: "${cut(p.t, 1500)}"${ph(p)} — ${score(p)} likes${p.best ? ', and it is one of the best posts right now' : ''}
Comments so far (#index):
${thread}

Some time has passed. Write what was added since, in ${outLang()}: one to four new comments or replies from users of both sexes — people answering each other, arguing, joking, piling on, asking${p.mine ? ', and replying to the user' : `, the post's writer "${p.who}" coming back to answer`}. A reply belongs under a comment: give "to" the #number of that comment, or null for a new comment; "at" is the handle a reply answers when it answers a reply, else null. Now and then someone points at a comment with >>number. ${BY_RULE(men.map((x) => x.name).join(', ') || 'none yet')} ${boardVoice()} ${bfunLine()}${kindLine(p.tag)}${boardMem(d, 6) ? `\nThe board lately, which everyone here has read:\n${boardMem(d, 6)}` : ''}
${cap ? `A man in this thread may also have written to ${p.pub ? u : 'the writer'} privately: none up to ${cap}, usually none; under his exact handle, remembering what he wrote. Each note: {"who": his handle, "text": one short opening line in ${outLang()}, "photo": null}.` : 'No private notes this time.'}
${p.tea ? `It is an "Any tea?" post about ${p.tea.name}: a new comment that tells something about him carries "flag": "red" or "green", else null.` : ''}
JSON: {"comments":[{"to":null,"at":null,"who":"","by":null,"sex":"m|f","tier":"","text":"","photo":null${p.tea ? ',"flag":null' : ''}}],"notes":[]}`, noteFor('board'));
        still(cid); const o = jsonOf(res), list = (Array.isArray(o?.comments) ? o.comments : []).filter((x) => x?.text || x?.photo).slice(0, 4);
        let added = 0;
        for (const x of list) { const line = await boardLine(x, men), to = x.to != null && Number.isInteger(Number(x.to)) ? p.comments[Number(x.to) - 1] : null; if (p.tea && /^(red|green)$/i.test(String(x.flag ?? ''))) { const f = String(x.flag).toLowerCase()[0]; line.flag = f; p.flags ??= { r: 0, g: 0 }; p.flags[f] = (p.flags[f] ?? 0) + 1; } if (to) (to.re ??= []).push(line); else p.comments.push(line); added++; }
        if (p.poll && added) { p.poll.n = (p.poll.n ?? p.poll.o.map(() => 0)).map((v) => v + Math.floor(Math.random() * (added + 2))); }
        if (p.mine && added && !(ui.open && ui.view === 'board' && ui.post === pid)) { toast(`💬 내 글에 새 댓글 ${added}개`); bnote(d, `💬 내 글에 새 댓글 ${added}개`, { pid }); }
        const ns = (Array.isArray(o?.notes) ? o.notes : []).filter((x) => x?.text).slice(0, cap);
        if (ns.length) { notesIn(d, ns, p.t, !!p.pub, [...p.comments, ...p.comments.flatMap((x) => x.re ?? [])]); await notesFill(d); toast(ns.length > 1 ? `✉️ 쪽지가 ${ns.length}통 왔어요` : '✉️ 쪽지가 왔어요'); }
        if (p.mine && added) d.rubies += rb(added);
        bestUp(d);
    } catch (e) { /* the thread just stays as it was */ }
    done(`c:${pid}`, job); if (here() === cid) save(); render(); badge();
}
// 💬 under a post: what I just wrote gets answered, by the writer or by others
async function boardTalk(pid, ci) {
    const d = data(), p = d?.board?.find((x) => x.id === pid), c = p?.comments?.[ci]; if (!c || busy(`c:${pid}`)) return;
    const job = begin(`c:${pid}`), cid = here(); render();
    try {
        const mineLast = (c.re ?? []).filter((r) => r.me).at(-1) ?? c;
        const u = myName(), who = (x) => (x.me ? (x.pub ? u : oldMe(x, d) ? `"${x.who}"` : `"${myHandle(d)}" (the user)`) : x.who), open = !!mineLast.pub, men = menOnFling(d);
        const phOf = (x) => (x.lookEn || x.look ? ` [photo: ${cut(x.lookEn || x.look, 200)}]` : ''), ncap = open ? Math.min(3, noteCap(d, true, !!phOf(mineLast))) : Math.random() < .4 ? 1 : 0;
        const thread = p.comments.map((x, i) => `${i === ci ? '>> ' : ''}#${i + 1} ${who(x)}${gemEn(x, d)}: ${cut(x.t, 400)}${phOf(x)}${(x.re ?? []).map((r) => `\n    reply — ${who(r)}${gemEn(r, d)}${r.to ? ` (to @${r.to})` : ''}: ${cut(r.t, 300)}${phOf(r)}`).join('')}`).join('\n');
        const res = await ask('You write replies in the comment thread of a post on the anonymous board of the dating app Fling. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
The post${p.mine ? (p.pub ? ', written openly by the user under their own Fling profile' : ', written anonymously by the user') : ` by ${p.who}`}${gemEn(p, d, p)}: "${cut(p.t, 1500)}"${p.img ? ` [with a photo: ${cut(p.lookEn || p.look, 200)}]` : ''}
Comments (the thread marked >> is the one being answered):
${thread}

${open ? `${u} just wrote this openly, under their own Fling profile (${meLine(d)}), so everyone sees who it is and may react to ${u} as a person` : `The user, who comments as ${meOnBoard(d)}, just wrote`}${mineLast.to ? `, replying to @${mineLast.to}` : ''}: "${cut(mineLast.t, 800)}"${phOf(mineLast)}.${mineLast.to ? ` @${mineLast.to} is the one most likely to answer back.` : ''} ${open ? `Their tier gem shows beside their name: ${d.judge ? tierWord(d.judge.score) : 'the grey fail gem (never reviewed)'}; nobody asks it, and people react to it too. ` : ''}${bfunLine()}${boardMem(d, 6) ? `\nThe board lately, which everyone here has read:\n${boardMem(d, 6)}\n` : ''} Write one to three replies to it in ${outLang()}${p.mine ? '' : `; the post's writer "${p.who}" may be one of them`}, from other users of both sexes. They react honestly: agree, argue, tease, ask back, mock, now and then flirt. ${BY_RULE(men.map((x) => x.name).join(', ') || 'none yet')} ${boardVoice()}
${sexSeen(d) === 'a man' ? 'The writer is a man: only men who are into men send him notes or flirt; the rest just react. ' : ''}A man who liked what ${open ? u : 'the user'} wrote may also send a private blind note instead of replying in public: ${ncap ? `none up to ${ncap}, usually fewer; a note comes from a man already in this thread — ${p.mine ? 'a commenter' : `the post's writer "${p.who}" or a commenter`} — under his exact handle, and he remembers what he wrote there` : 'nobody does this time'}${open ? `; he has looked at ${u}'s profile and never asks what it already shows, while his own identity stays hidden` : ''}. Each note: {"who": his handle, "text": one short opening line in ${outLang()}, "photo": null or what a photo he attaches shows}.
Replies may also answer each other: "at" is the handle a reply answers (the user's handle, or someone else's in this thread), or null.
JSON: {"replies":[{"who":"","by":null,"sex":"m|f","tier":"","at":null,"text":"","photo":null}],"notes":[]} ("photo": null, or now and then what a photo a replier attaches shows)`, noteFor('board'));
        still(cid); const o = jsonOf(res);
        const got = await Promise.all((Array.isArray(o?.replies) ? o.replies : []).filter((r) => r?.text || r?.photo).slice(0, 3).map((r) => boardLine(r, men)));
        const ns = (Array.isArray(o?.notes) ? o.notes : []).filter((x) => x?.text).slice(0, ncap);
        if (!got.length && !ns.length) throw new Error('답글이 없어요');
        (c.re ??= []).push(...got);
        if (!(ui.open && ui.view === 'board' && ui.post === pid)) bnote(d, `↳ 내 댓글에 답글 ${got.length}개`, { pid });
        if (ns.length) { notesIn(d, ns, `(a comment under the post "${cut(p.t, 200)}") ${mineLast.t}`, open, [...p.comments, ...p.comments.flatMap((x) => x.re ?? []), ...got], p.mine ? null : p); await notesFill(d); toast(ns.length > 1 ? `✉️ 댓글을 보고 쪽지가 ${ns.length}통 왔어요` : '✉️ 댓글을 보고 쪽지가 왔어요'); }
    } catch (e) { toast(`답글을 못 받았어요: ${e?.message ?? e}`); }
    p.act = now(d); bestUp(d);
    done(`c:${pid}`, job); if (here() === cid) save(); render(); badge();
}
// 🧐 a few members of this world rate my profile
// 🧐 grades: [lowest score, mark, name, rubies]; a better grade than ever before pays the difference, so judging again cannot be farmed
const GRADES = [[4.8, 'dia', '다이아', 100], [4.4, 'gold', '골드', 40], [4.0, 'silver', '실버', 15], [3.5, 'bronze', '브론즈', 5], [0, 'stone', '탈락', 0]];
// the grade's gem, drawn: one cut stone in the grade's colour
const gem = (k) => `<svg class="ft-gem g-${k}" viewBox="0 0 24 24" aria-hidden="true"><path class="a" d="M6 3h6L9 9zM12 3h6l-3 6z"/><path class="b" d="M6 3 9 9H1zM12 3l3 6H9zM18 3l5 6h-8zM9 9h6l-3 13z"/><path class="c" d="M1 9h8l3 13zM15 9h8L12 22z"/><path class="s" d="M4.5 7.5 7 4.5"/></svg>`;
const gradeOf = (s) => GRADES.find(([n]) => s >= n) ?? GRADES.at(-1);
const PASS = 3.5, MEAN = 3.2;
// 💎 "tier" on Fling is the member gem, never a game rank: every AI call is told so; a man of a higher tier than mine is harder to match with, a lower one easier
const TIER_EN = { dia: 'Diamond', gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
// whose tier it is goes into the words, so the AI never mixes his up with mine
const tierEn = (s, who = '') => { const g = gradeOf(s), of = who ? `${who}'s` : 'the'; return g[1] === 'stone' ? `${who ? `${who} has ` : ''}no Fling tier yet (members rated ${of} profile ${s}/5, under the 3.5 needed for Bronze)` : `${who ? `${who}'s ` : ''}Fling tier: ${TIER_EN[g[1]]} (members rated ${of} profile ${s}/5)`; };
const tierWord = (s) => TIER_EN[gradeOf(s)[1]] ?? 'no tier';
const BOARD_GEM = 'On this board every handle, anonymous or open, shows its writer\'s Fling tier gem right beside it, so everyone sees everyone\'s tier at a glance (given in [brackets] beside each writer below). Nobody asks the tier of someone whose gem shows: they can already see it, and they react to it — a Diamond gets thirsted over, envied or accused of faking, a Bronze gets mocked or ignored, a grey fail gem gets looked down on. Some users never took the profile review (grey gem): they only post, comment and send notes, and get teased about being scared of it. A few hide their gem (a 🔒 shows): people bug them to show it or assume the worst. Give every writer you add "tier": their gem — "dia", "gold", "silver", "bronze" or "none" (grey); about a third have the grey gem (never reviewed or failed), about a third are bronze, fewer silver, few gold, and a Diamond is rare; a handle already shown with a gem keeps that gem, and what anyone says about their own tier matches it.';
// 📚 a cast adapted from an anime, a game or a novel: in this world that work does not exist
const FIC_NOTE = 'The people of this story may be adapted from an existing anime, manga, game, film or novel into this setting. In this world that source work does not exist: nobody has heard of it, nobody compares anyone to its characters or quotes it, and its title and fandom never come up. Names, looks and habits are just a person\'s own here. The one exception: when the story itself is about that work (its fans, its making), it exists as the story says.';
// 🖼 every picture on Fling is a photo of a real person, whatever style it was drawn in
const PIC_NOTE = 'Every picture on Fling, a profile picture or a photo sent in a chat, is a real photo of a real person in this world. Never call it a drawing, anime, a cartoon, an illustration, AI art or a fake, never mention its art style, and never mention a watermark, signature, logo, stamp or text added on top of it; ignore those as if they were not there.';
// 🍑 자두: the board's slang word, the plum fruit; models read it as a name or a romanization unless told
const JADU_NOTE = 'Fling slang: "자두" is the Korean word for the plum (the fruit). On Fling it is what people call someone who is taken (married or in a relationship) and secretly dating on the side; "자두끼리" means among such people, "자두 글" a post by one. It is never a name and never written "jadu": in Korean write 자두, in any other language use that language\'s word for plum (English: "plum") in this sense.';
const TIER_NOTE = 'On Fling, "tier" (티어) or "member grade" (등급) means Fling\'s own member tiers, shown as a gem on every profile: Bronze (members rated the profile 3.5+ out of 5), Silver (4.0+), Gold (4.4+), Diamond (4.8+). A tier given anywhere below is exact: never call anyone by a different tier, never round it up or down, and never invent the tier of someone whose tier is not given. People brag about, tease, envy or ask about each other\'s tier. It never means a rank in League of Legends or any other game, unless someone plainly says they are talking about a game.';
// 🧐 how hard the crowd is to please: [label, how members score, nudge to every score]
const JUDGE_LV = {
    easy: ['너그러움', 'Members are in a generous mood today: they score kindly, the average profile lands near 3.7 and a decent one passes easily; 4 and above for a profile filled in with care, 4.5 and above for a really striking one.', .3],
    normal: ['보통', 'Members are hard to impress: the average profile on Fling lands near 3.2 and 3.5 is the pass line. An empty or lazy profile scores 1 to 2.5; a decent but ordinary one 3 to 3.6; 4 and above is only for a profile that is filled in with care — attractive photos, wit, detail, a vivid sense of who they are — 4.5 and above is rare, and 4.8 and above almost never happens.', 0],
    hard: ['깐깐함', 'Members are picky and quick to judge: the average profile lands near 3.0, passing 3.5 takes a genuinely good profile, 4 and above only an excellent one, and 4.5 and above almost never happens.', -.2],
    hell: ['지옥', 'Members are brutal and jaded: they nitpick everything and are almost never impressed. The average profile lands near 2.6, passing 3.5 takes an outstanding profile, and 4.5 and above essentially never happens.', -.5],
};
const judgeLv = () => JUDGE_LV[cfg().judgeLv] ?? JUDGE_LV.normal;
// where the score stands among all members: top or bottom so many percent
const rankJ = (j) => j?.pct || rankOf(j?.score ?? MEAN);
const rankOf = (s) => { const p = 1 / (1 + Math.exp(-1.702 * (s - MEAN) / .6)); return p >= .5 ? `상위 ${Math.max(1, Math.round((1 - p) * 100))}%` : `하위 ${Math.max(1, Math.round(p * 100))}%`; };
const gradeText = (j) => `${j.score} · ${gradeOf(j.score)[2]}`;
// the prize is handed over when the vote ends, not before
function judgePay(d) { const j = d?.judge; if (!j?.gain) return 0; const n = j.gain; delete j.gain; d.rubies += n; save(); return n; }
const judgeToast = (d) => { const j = d.judge, n = judgePay(d); toast(`🧐 ${gradeText(j)} · ${rankJ(j)}${n ? ` · ◆ +${n}` : ''}`); };
// 🧐 profile review: one call writes a crowd's worth of short comments; the screen then plays them as a live vote
async function judge() {
    const d = data(); if (!d || busy('judge')) return;
    // 🔁 the same profile again costs rubies; a changed one is reviewed for free
    const paidRe = reJudgePaid(d); if (paidRe && d.rubies < COST.judge) return toast(`루비가 모자라요 · 프로필을 고치면 무료로 다시 받을 수 있어요`);
    const prev = d.judge && !d.judge.hand && d.judge.tip?.t && d.judge.sig !== profSig(d) ? d.judge : null;   // a changed profile is checked against what members missed last time
    const job = begin('judge'), cid = here(), u = myName(); ui.live = null; judgePay(d); render();
    try {
        const res = await ask('You write the live reactions to a new profile on the dating app Fling inside a story world. Answer with JSON only, no other text.', `Setting: ${worldOf(d) ?? cut(worldText(), 600)}
New profile — ${u}: ${meLine({ ...d, judge: null })}
Fling puts every new profile to a live vote: over a thousand members, men and women, rate it from 1.0 to 5.0 while comments scroll past. Write 24 of those comments in ${outLang()}, about half from men and half from women, each under an invented handle with that member's own score.
Each comment is one very short line, a few words, the way people type into a live chat: a gut reaction to one thing they noticed — a photo, the line, the job, a detail, what is missing. Blunt, jokey, thirsty, jealous, nitpicky, bored, kind: no two alike, no full reviews, no advice paragraphs. Men and women notice different things.
Scores are honest and sit close together around what the profile deserves: members differ a little, not wildly, and nobody gives a score far below the rest over something trivial (a pet peeve, a word they did not like); a low score needs a real reason. Women on Fling are warm toward other profiles and score generously, a little above the men. Every photo is a real photo of the person: nobody comments on art style, anime, drawings, filters or watermarks. ${judgeLv()[1]}
Also give "tip": one short line in ${outLang()}, the one thing members most wished this profile showed or did better, the change that would raise the score most; plain and specific, never cruel.
${prev ? `Last time members most wished for this: "${cut(prev.tip.t, 200)}". Also give "fixed": true if the profile now clearly does that, false if not.\n` : ''}JSON: {"reviews":[{"who":"","sex":"m|f","score":0,"text":""}],"tip":""${prev ? ',"fixed":false' : ''}}`);
        still(cid); const o = jsonOf(res);
        const rs = await Promise.all((Array.isArray(o?.reviews) ? o.reviews : []).filter((r) => r?.text).slice(0, 30).map(async (r) => ({ who: String(r.who ?? '익명').slice(0, 24), sex: String(r.sex ?? '').toLowerCase().startsWith('f') ? 'f' : 'm', score: clamp(Math.round(((Number(r.score) || 3) + judgeLv()[2]) * 10) / 10, 1, 5), ...(await seen(String(r.text).slice(0, 200))) })));
        still(cid); if (!rs.length) throw new Error('심사평이 없어요');
        const tip = String(o?.tip ?? '').trim() ? await seen(String(o.tip).trim().slice(0, 200)) : null; still(cid);
        // no lone bombs: nobody lands more than 0.4 under where the crowd is
        { const a0 = rs.reduce((n, r) => n + r.score, 0) / rs.length; for (const r of rs) r.score = Math.max(r.score, Math.round((a0 - .4) * 10) / 10); }
        // fixed what they missed: the crowd lands a little above last time (one step at a time, so the tiers stay hard to climb)
        if (prev && o?.fixed === true) { const a1 = rs.reduce((n, r) => n + r.score, 0) / rs.length, aim = Math.min(5, prev.score + .2 + Math.random() * .2); if (a1 < aim) for (const r of rs) r.score = clamp(Math.round((r.score + aim - a1) * 10) / 10, 1, 5); }
        const avg = (l) => (l.length ? Math.round(l.reduce((n, r) => n + r.score, 0) / l.length * 10) / 10 : 0), fix = (v) => (d.me.auto ? clamp(v, 3.0, 3.8) : v);   // a quiz-made profile lands in the middle: nothing wrong with it, nothing that stands out
        const score = fix(avg(rs));
        const paid = d.judgePaid ?? 0, prize = gradeOf(score)[3]; d.judgePaid = Math.max(paid, prize);
        d.judge = { sig: profSig(d), score, pass: score >= PASS, lv: cfg().judgeLv ?? 'normal', ...(prize > paid ? { gain: prize - paid } : {}), reviews: rs, ...(tip ? { tip } : {}), n: 1000 + Math.floor(Math.random() * 480), m: fix(avg(rs.filter((r) => r.sex === 'm')) || score), f: fix(avg(rs.filter((r) => r.sex === 'f')) || score) };
        if (paidRe) d.rubies -= COST.judge;
        ui.live = { cid, at: Date.now(), ms: 9000 + rs.length * 450, seed: Math.random() * 9 };
    } catch (e) { toast(`심사를 못 받았어요: ${e?.message ?? e}`); }
    done('judge', job); if (here() === cid) save(); render(); judgeLive();
}
// the vote as it plays: the head count climbs, the gauge wobbles toward the final score and comments drop in one by one
const judgeRow = (r) => `<div class="ft-jc ${r.sex ?? ''}"><small>${r.sex === 'f' ? '♀' : r.sex === 'm' ? '♂' : ''} ${esc(r.who)}</small><span>${esc(sh(r))}</span><b>★ ${r.score}</b></div>`;
const judgeLvChips = () => (ui.live || busy('judge') ? '' : `<p class="ft-label" data-tip="심사하는 회원들이 얼마나 깐깐한지">심사 난이도</p>${chips('jlv', Object.entries(JUDGE_LV).map(([k, v]) => [k, v[0]]), (k) => (cfg().judgeLv ?? 'normal') === k)}`);
// 🔁 a review of the very same profile again is paid; after any change it is free
const reJudgePaid = (d) => !!d?.judge && !d.judge.hand && d.judge.sig === profSig(d);
const judgeBtn = (d) => (ui.live ? '' : `${judgeLvChips()}<button class="ft-cta" data-act="judge"${d.judge ? ` data-tip="${reJudgePaid(d) ? '프로필을 그대로 두고 다시 받으면 루비가 들어요. 고치고 받으면 무료예요' : '프로필이 바뀌어서 무료로 다시 받을 수 있어요'}"` : ''}>${busy('judge') ? '회원들이 프로필을 보는 중…' : d.judge ? (reJudgePaid(d) ? `다시 심사받기 ◆ ${COST.judge}` : '다시 심사받기 · 무료') : '심사받기'}</button>${busy('judge') ? '' : judgeHand(d)}`);
// ✏️ the tier set by hand: no members, no call, no rubies
function judgeHand(d) {
    const j = d.judge, m = /^(상위|하위)\s*(\d+(?:\.\d+)?)%$/.exec(j?.pct ?? '');
    return `<details class="ft-relfine"><summary data-tip="AI 없이 점수와 상위 · 하위 몇 %인지를 직접 정해요. 직접 정한 등급은 루비를 안 줘요">✏️ 내 맘대로 정하기</summary><form class="ft-form row" data-act="judge-set"><input name="s" type="number" min="1" max="5" step="0.1" value="${j?.score ?? 4}" aria-label="점수"><select name="w"><option value="">%는 알아서</option><option value="상위"${m?.[1] === '상위' ? ' selected' : ''}>상위</option><option value="하위"${m?.[1] === '하위' ? ' selected' : ''}>하위</option></select><input name="p" type="number" min="0.1" max="99" step="0.1" value="${m?.[2] ?? ''}" placeholder="%" aria-label="퍼센트"><button class="ft-cta">정하기</button></form></details>`;
}
function judgeSet(f) {
    const d = data(); if (!d) return;
    const score = clamp(Math.round((Number(f.elements.s.value) || 0) * 10) / 10, 1, 5), w = f.elements.w.value, pv = Number(f.elements.p.value), pct = w && pv > 0 ? `${w} ${Math.round(clamp(pv, .1, 99) * 10) / 10}%` : '';
    const old = d.judge;
    d.judge = { sig: profSig(d), score, pass: score >= PASS, lv: 'hand', hand: true, ...(pct ? { pct } : {}), reviews: [], n: old?.n ?? 1000 + Math.floor(Math.random() * 480), m: score, f: score };
    ui.live = null; save(); render(); toast(`✏️ ${gradeText(d.judge)} · ${rankJ(d.judge)}`);
}
function judgeBox(d) {
    const j = d.judge, on = !!ui.live; if (!on) judgePay(d);
    return `<div class="ft-jg${on ? ' live' : ''}"><div class="ft-jg-top"><b id="ft-jg-s">${on ? '0.0' : j.score}</b><small id="ft-jg-c">${on ? '투표 시작…' : j.hand ? '✏️ 직접 정함' : j.n ? `${j.n.toLocaleString()}명 참여` : `${j.reviews.length}명 참여`}</small><em id="ft-jg-p">${on ? 'LIVE' : `${gem(gradeOf(j.score)[1])}${gradeOf(j.score)[2]}`}</em></div><div class="ft-jg-bar"><i id="ft-jg-b" style="width:${on ? 0 : j.score * 20}%"></i><u style="left:${PASS * 20}%"></u></div>${j.n ? `<div class="ft-jg-mf"><span>♂ 남자 <b id="ft-jg-m">${on ? '–' : j.m}</b></span><span>♀ 여자 <b id="ft-jg-f">${on ? '–' : j.f}</b></span>${on ? '' : `<span class="ft-jg-rk">${rankJ(j)} · 평균 ${MEAN}</span>`}</div>` : ''}<div class="ft-jg-gr">${GRADES.slice(0, 4).reverse().map((g) => `<span class="${!on && gradeOf(j.score) === g ? 'on' : ''}" data-g="${g[0]}" data-tip="${g[2]} · ${g[0]}점부터 · 루비 ${g[3]}개">${gem(g[1])}<small>${g[0].toFixed(1)}</small></span>`).join('')}</div>${!on && j.tip ? `<p class="ft-jg-tip" data-tip="회원들이 제일 아쉬워한 점이에요">💡 ${esc(sh(j.tip))}</p>` : ''}</div>${judgeBtn(d)}<div class="ft-jg-feed" id="ft-jg-feed">${on ? '' : j.reviews.map(judgeRow).join('')}</div>`;
}
let judgeT = 0;
function judgeLive() {
    clearInterval(judgeT); if (!ui.live) return;
    const step = () => {
        const L = ui.live, j = data(false)?.judge, box = $('ft-jg-feed');
        if (!L || !j || !box || ui.edit !== 'judge' || !ui.open) { clearInterval(judgeT); if (ui.live) { const same = here() === ui.live.cid; ui.live = null; if (j && same) judgeToast(data(false)); render(); } return; }
        const q = clamp((Date.now() - L.at) / L.ms, 0, 1), ease = 1 - (1 - q) ** 2, t = q * 40 + L.seed;
        if (q >= 1) { clearInterval(judgeT); ui.live = null; judgeToast(data(false)); return render(); }
        // early votes swing wide, later ones barely move the needle
        const sway = (k) => (Math.sin(t * 1.7 + k) + Math.sin(t * .6 + k * 2)) * .45 * (1 - ease) ** 1.5, at = (v, k) => clamp(v + sway(k), 1, 5).toFixed(1);
        $('ft-jg-s').textContent = at(j.score, 0); const gNow = gradeOf(Number(at(j.score, 0)))[0]; document.querySelectorAll('#fate .ft-jg-gr span').forEach((x) => x.classList.toggle('on', Number(x.dataset.g) === gNow)); $('ft-jg-b').style.width = `${at(j.score, 0) * 20}%`;
        $('ft-jg-c').textContent = `${Math.max(1, Math.round(j.n * ease)).toLocaleString()}명 참여 중`;
        if ($('ft-jg-m')) { $('ft-jg-m').textContent = at(j.m, 2); $('ft-jg-f').textContent = at(j.f, 4); }
        const k = Math.min(j.reviews.length, Math.floor(q * (j.reviews.length + 1)));
        if (box.childElementCount > k) box.innerHTML = ''; for (let i = box.childElementCount; i < k; i++) box.insertAdjacentHTML('afterbegin', judgeRow(j.reviews[i]));
    };
    judgeT = setInterval(step, 110); step();
}

// ---------- ◆ rubies: missions and the draw ----------
function draw() {
    const d = data(); if (!d) return;
    if (d.rubies < COST.draw) return toast('루비가 모자라요');
    d.rubies -= COST.draw; const r = Math.random();
    if (r < .4) ui.drawn = '꽝이에요 (；′⌒`)';
    else if (r < .7) { const n = 8 + Math.floor(Math.random() * 38); d.rubies += n; ui.drawn = `◆ 루비 ${n}개!`; }
    else if (r < .85) { d.tickets++; ui.drawn = '🔓 숨긴 정보 열람권 1장!'; }
    else { d.lucky = true; ui.drawn = '✨ 운명 카드! 다음에 찾을 때 딱 맞는 사람이 한 명 나와요'; }
    save(); render();
}

// ---------- 💌 the event: he wants to meet, and you decide whether he enters the story ----------
const STORY_HOW = '📖 본편에 알렸어요. 이야기가 약속 시간 · 장소에 닿으면 이 사람이 나와요. 만난 뒤 ⋯ 메뉴에서 데이트 후기를 남기면 「만난 사이」로 바뀌어요';
async function invite(id) {
    const d = data(), p = d?.people?.[id]; if (!p || busy(id)) return;
    const u = myName(), job = begin(id), cid = here();
    p.ask = false; render();
    try {
        await detail(id); still(cid); stillHim(d, p);
        if (p.date?.when) { const when = await tr(p.date.when) || p.date.when, where = await tr(p.date.where) || p.date.where; still(cid); stillHim(d, p); p.status = 'story'; p.storyAt = (ctx().chat ?? []).length; p.msgs.push({ sys: true, t: `📅 ${when}${where ? ` · ${where}` : ''}` }, { sys: true, t: `${STORY_HOW}${aloneOf(p) ? '. 👥 둘만 만나기라 본편 캐릭터는 이 만남에 안 끼어들어요' : ''}${hideOn(d) ? '. 🙈 완전 별개라 후기를 쓰면 본편의 데이트 장면이 숨겨져요' : ''}` }); toast(`${nm(p)}님이 스토리에 들어와요`); done(id, job); save(); setStory(); return render(); }
        const res = await ask('You plan a first date inside a story world. Answer with JSON only, no other text.', `[Story world]
${worldText()}
[/Story world]

${manText(p, d)}

Thread (oldest first):
${thread(p.msgs, p.name, 14)}

${p.name} and ${u} agree to meet in person for the first time. Pick a time a few days after the story's current moment (not today or tonight, unless the two plainly settled on that in the thread) and a place that exists in this world near ${u}, both fitting what the two talked about.
JSON: {"when":"the time, in ${outLang()}","where":"the place, in ${outLang()}","plan":"two English sentences: what was agreed, and how he feels going in","text":"his message settling the date, in ${outLang()}"}`, noteFor('talk', p));
        still(cid); stillHim(d, p); const o = jsonOf(res); if (!o?.when || !o?.where) throw new Error('약속을 못 잡았어요');
        const when = String(o.when).slice(0, 60), where = String(o.where).slice(0, 80);
        p.date = { when, where, plan: String(o.plan ?? '').slice(0, 400) };
        p.status = 'story'; p.storyAt = (ctx().chat ?? []).length; if (o.text) p.msgs.push(await seen(String(o.text).slice(0, 6000))); later0(() => remember(id));
        p.msgs.push({ sys: true, t: `📅 ${await tr(when) || when} · ${await tr(where) || where}` }, { sys: true, t: `${STORY_HOW}${aloneOf(p) ? '. 👥 둘만 만나기라 본편 캐릭터는 이 만남에 안 끼어들어요' : ''}${hideOn(d) ? '. 🙈 완전 별개라 후기를 쓰면 본편의 데이트 장면이 숨겨져요' : ''}` });
        toast(`${nm(p)}님이 스토리에 들어와요`);
    } catch (e) { p.ask = true; if (e?.message !== LEFT) toast(`${e?.message ?? e}. 다시 눌러 주세요.`); }
    done(id, job); if (here() === cid) { save(); setStory(); } render();
}

// a job that runs once the current one has let go of its lock
const later0 = (fn) => setTimeout(fn, 0);
// ---------- what the story is told ----------
// only men you let in are known to the story; the rest of the inbox stays on the phone until someone looks
// what a Fling man knows about the one waiting for me in the story
function relMan(p, d) {
    if (!relOn(d) || d.rel.res === 'end') return relOn(d) && d.rel.res === 'end' && knowsOf(p, d) ? ` You know ${myName()} recently broke up with their ${relKind(d)} over Fling.` : '';
    const who = relWho(d), kind = relKind(d), hit = d.rel.caught?.find((c) => c.id === p.id);
    if (d.rel.mode === 'open') return ` You know ${myName()} has a ${kind}, ${who}, and that the two agreed to an open relationship; how you feel about that is up to you.`;
    const slang = ' (On Fling, taken people who date on the side are called "자두", plums; you may use the word.)';
    if (!knowsOf(p, d)) return ` As far as you know, ${myName()} is single: they have never mentioned anyone, and you have no reason to think otherwise.`;
    const fresh = (p.learned ?? 0) > 0 ? ` You have only just found out (${p.learnedHow || 'by chance'}) that ${myName()} has a ${kind}, ${who}, and kept it from you: this is on your mind right now, and your next texts react to it as you would — hurt, angry, cold, oddly thrilled, or calling it off.` : '';
    if (fresh) p.learned -= 1;
    return ` You know ${myName()} has a ${kind}, ${who}, who does not know about you.${fresh} How you feel about being the secret is yours: thrilled, jealous, pushy, careful or quietly hurt.${hit ? ` ${who} found out about you (${hit.how}).` : ''}${slang}`;
}
// a slim line in his room while it matters: how close the partner is to finding out, and whether he thinks I am single
function relBar(p, d) {
    if (!relOn(d) || d.rel.mode === 'apart' || d.rel.res === 'end' || p.status === 'gone') return '';
    if (d.rel.mode === 'open') return `<div class="ft-relbar"><span>🤝 ${esc(relWho(d))}도 아는 사이</span></div>`;
    const sus = Math.round(d.rel.sus ?? 0), st = d.rel.open ? '들킴' : stageOf(sus)[1], k = knowsOf(p, d);
    return sus < 25 && !d.rel.open && k ? '' : `<div class="ft-relbar${sus >= 75 || d.rel.open ? ' hot' : ''}"><span>💔 ${esc(relWho(d))} · ${st}</span>${sus >= 25 || d.rel.open ? `<i style="--w:${sus}%"></i>` : ''}<small>${k ? '그도 알아요' : '나를 싱글로 알아요'}</small></div>`;
}
// ---------- 💔 the story and Fling: is someone waiting in the story, and how far may Fling reach them ----------
// kinds and modes: the Korean is shown, the English goes to the AI
const REL_KIND = [['some', '썸', 'someone they are seeing, not official yet'], ['lover', '연인', 'partner'], ['fiance', '약혼', 'fiancé(e)'], ['spouse', '배우자', 'spouse']];
const REL_MODE = [['apart', '🔒 완전 별개', '플링 일은 본편에 하나도 안 새어 나가요. 본편 상대는 끝까지 몰라요'], ['secret', '🤫 몰래, 들킬 수도', '의심이 천천히 쌓여요. 조심하면 안 들킬 수 있어요'], ['caught', '🔥 들키고 싶음', '의심이 빨리 쌓이고 흔적 · 추궁이 자주 나와요. 결국 들켜요'], ['open', '🤝 합의된 관계', '본편 상대도 알고 허락한 사이예요. 대신 질투 · 규칙이 생겨요']];
const REL_STAGE = [[0, '평온'], [25, '눈치'], [50, '떠보기'], [75, '추궁'], [100, '들킴']];
// what a date can leave behind: [key, shown, English with {u} and {where}]
const TRACE_IC = { scent: '🌸', mark: '💋', receipt: '🧾', photo: '📸', late: '🌙', gift: '🎁' };
const TRACES = [['scent', '옷에 밴 그의 향', "his cologne lingering on {u}'s clothes"], ['mark', '목에 남은 자국', "a faint mark on {u}'s neck"], ['receipt', '2인분 영수증', 'a receipt for two from {where}'], ['photo', '폰에 남은 둘 사진', "a photo of {u} with him still in {u}'s phone"], ['late', '새벽에 온 그의 문자', "a late-night text from him lighting up {u}'s phone"], ['gift', '처음 보는 선물', 'a gift {u} cannot explain']];
const REL_RES = [['forgive', '💧 용서받음'], ['hide', '🎭 둘러댔음'], ['open', '🤝 열린 관계로'], ['end', '💔 헤어짐']];
const relOf = (d) => (d.rel ??= { has: false, who: '', kind: 'lover', mode: 'secret', sus: 0, why: [], traces: [], caught: [], speed: 'normal', trace: 'some', kdef: 'no' });
const relOn = (d) => !!d?.rel?.has;
const relMode = (d) => (relOn(d) ? d.rel.mode : '');
const sneaking = (d) => ['secret', 'caught'].includes(relMode(d)) && d.rel.res !== 'end';
const relWho = (d) => String(d.rel?.who ?? '').trim() || ctx().name2 || 'their partner';
const relKind = (d) => REL_KIND.find((x) => x[0] === d.rel?.kind)?.[2] ?? 'partner';
const stageOf = (sus) => REL_STAGE.filter(([n]) => sus >= n).at(-1);
// does this Fling man know that someone is waiting for me in the story
const knowsOf = (p, d) => p.knows ?? (d.rel?.kdef === 'yes' ? true : d.rel?.kdef === 'half' ? [...String(p.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 === 0 : false);
// suspicion grows with what a partner could pick up; how fast depends on the mode and the chosen speed
function susUp(d, n, why = '', whyKo = '') {
    if (!sneaking(d) || d.rel.pend || d.rel.open) return;
    const mult = (d.rel.mode === 'caught' ? 2.2 : .6) * ({ slow: .5, normal: 1, fast: 1.8 }[d.rel.speed] ?? 1);
    d.rel.sus = clamp(Math.round(((d.rel.sus ?? 0) + n * mult) * 10) / 10, 0, 100);
    if (why && n > 0) { d.rel.why = [{ en: why, ko: whyKo || why, at: turnNo() }, ...(d.rel.why ?? []).filter((x) => x.en !== why)].slice(0, 4); }
    if (d.rel.sus >= 100 && !d.rel.pend) {
        const men = Object.values(d.people).filter((p) => p.status !== 'gone' && p.msgs.some((m) => !m.sys)).sort((a, b) => (b.like ?? 0) - (a.like ?? 0));
        const man = men[0]; if (!man) return;
        const HOWS = [`a Fling message from ${man.name} popping up on ${myName()}'s phone while they are together`, `the Fling app left open on ${myName()}'s phone, mid-conversation with ${man.name}`, `someone who saw ${myName()} out with ${man.name}`, `${man.name}'s number saved under a fake name in ${myName()}'s phone`];
        const tr0 = (d.rel.traces ?? []).find((t) => t.who === man.id), how = tr0 ? TRACES.find((t) => t[0] === tr0.k)?.[2].replace(/\{u\}/g, myName()).replace(/\{where\}/g, man.date?.where || 'a place they never go') : HOWS[Math.floor(Math.random() * HOWS.length)];
        d.rel.pend = { id: man.id, name: man.name, how };
    }
}
// 🎭 both sides fooled: a man who thinks I am single can find out, and then he reacts in his next texts
function heLearns(d, p, how, howKo) {
    if (!relOn(d) || knowsOf(p, d) || d.rel.mode === 'open') return;
    p.knows = true; p.learned = 3; p.learnedHow = how;
    p.msgs.push({ sys: true, t: `💥 ${nm(p)}님이 내 ${REL_KIND.find((x) => x[0] === d.rel.kind)?.[1] ?? '상대'}가 있는 걸 알게 됐어요 · ${howKo}` });
    p.unread = (p.unread ?? 0) + 1; toast(`💥 ${nm(p)}님이 내 상대가 있는 걸 알게 됐어요`, () => goRoom(p.id));
}
const LEARN_HOW = [['a call from ' + '{who}' + ' lighting up the phone during the date', '데이트 중 걸려 온 전화'], ['a ring, or the pale line where one usually is', '반지 자국'], ['a photo of the two of them on the lock screen', '잠금화면 사진'], ['a slip of the tongue', '말실수']];
// a date can leave a trace behind; the chance follows the mode and the chosen amount
function leaveTrace(d, p) {
    if (!sneaking(d)) return;
    const base = { none: 0, some: .25, often: .5 }[d.rel.trace] ?? .25, ch = base + (d.rel.mode === 'caught' ? .25 : 0);
    if (Math.random() >= ch) return;
    const t = TRACES[Math.floor(Math.random() * TRACES.length)];
    d.rel.traces = [{ k: t[0], who: p.id, at: turnNo() }, ...(d.rel.traces ?? [])].slice(0, 4);
    susUp(d, 8, `${t[2].replace(/\{u\}/g, myName()).replace(/\{where\}/g, p.date?.where || 'somewhere')}`, t[1]);
    toast(`👀 흔적이 남았어요: ${t[1]}`);
}
// each story turn: what the partner could have picked up since the last one
function relTurn(d) {
    if (!relOn(d)) return;
    const r = d.rel;
    // the reveal that was set up for this turn has happened
    if (r.pend && r.pendAt != null && turnNo() > r.pendAt) {
        const p = d.people[r.pend.id]; r.caught = [{ id: r.pend.id, name: r.pend.name, how: r.pend.how, at: now(d) }, ...(r.caught ?? [])].slice(0, 6); r.open = true; r.sus = 100;
        if (p && Math.random() < .5) heLearns(d, p, `${relWho(d)} found out and confronted ${myName()} about him`, '내 상대에게 들킨 일로');
        delete r.pend; delete r.pendAt; toast(`💔 ${relWho(d)}에게 들켰어요 · 「본편과의 관계」에서 어떻게 됐는지 고를 수 있어요`); return;
    }
    if (!sneaking(d)) return;
    // traces fade after a while; so does suspicion when nobody on Fling is in the picture
    r.traces = (r.traces ?? []).filter((t) => turnNo() - t.at <= 8);
    const live = Object.values(d.people).filter((p) => p.status !== 'gone' && p.like >= (r.mode === 'caught' ? 15 : 30) && p.msgs.some((m) => !m.me && !m.sys));
    if (!live.length) { r.sus = Math.max(0, (r.sus ?? 0) - 2); return; }
    susUp(d, Math.min(3, live.length) * 1.2, 'how much ' + myName() + ' is on their phone lately, smiling at it', '폰을 자주 보며 웃음');
    const plans = Object.values(d.people).filter((p) => p.status === 'story' && !metUp(p) && p.date?.when);
    if (plans.length) susUp(d, plans.every((p) => p.alibiEn) ? 1 : 2.5, `${myName()} being vague about upcoming plans`, '약속을 얼버무림');
}
const plansOf = (d) => Object.values(d.people ?? {}).filter((p) => p.status === 'story' && !metUp(p));
// what the story is told about the partner, every turn
function relText(d, u) {
    if (!relOn(d)) return '';
    const r = d.rel, who = relWho(d), kind = relKind(d), men = Object.values(d.people).filter((p) => p.status !== 'gone' && p.msgs.some((m) => !m.sys));
    if (r.res === 'end') return `[${who} and ${u} broke up after ${who} found out about ${r.caught?.[0]?.name ?? 'someone from Fling'}. That is where things stand between them now.]`;
    if (r.mode === 'apart') return `[${who} is ${u}'s ${kind}. ${u}'s life on Fling stays entirely apart from ${who}: ${who} never notices, suspects or finds out anything about it, and it never comes up between them.]`;
    if (r.mode === 'open') return `[${who} is ${u}'s ${kind} and knows ${u} dates others on Fling${men.length ? ` (${men.slice(0, 4).map((p) => p.name).join(', ')})` : ''}: the two agreed to an open relationship. Nothing about it is a secret; ${who} may still ask about it, feel jealous, set or test rules, or want to be told everything.]`;
    const st = stageOf(r.sus ?? 0)[0], why = (r.why ?? []).map((x) => x.en).slice(0, 3).join('; ');
    const stage = st >= 75 ? `${who} is openly suspicious${why ? ` (${why})` : ''} and presses ${u} for answers when they are together: checks stories against each other, may ask to see the phone.` : st >= 50 ? `${who} is quietly testing ${u}${why ? ` (because of ${why})` : ''}: casual questions about where they were and who keeps texting, a glance at the phone.` : st >= 25 ? `${who} has started to notice small things${why ? ` (${why})` : ''} but says nothing yet: a look, a pause, a question left unasked.` : `${who} suspects nothing.`;
    const traces = (r.traces ?? []).map((t) => TRACES.find((x) => x[0] === t.k)?.[2].replace(/\{u\}/g, u).replace(/\{where\}/g, d.people[t.who]?.date?.where || 'somewhere')).filter(Boolean);
    const alibis = Object.values(d.people).filter((p) => p.status === 'story' && !metUp(p) && p.alibiEn).map((p) => `for the date with ${p.name}, ${u} told ${who}: "${p.alibiEn}"`);
    const last = r.caught?.[0], base = last && r.open ? `${who} is ${u}'s ${kind} and has just found out about ${last.name} from Fling (${last.how}); nothing is settled yet, and the story decides what ${who} does next.` : last && r.res === 'forgive' ? `${who} is ${u}'s ${kind}. ${who} once found out about ${last.name} from Fling and forgave ${u}; the trust is fragile, they watch more closely now, and they cannot be sure it is really over.` : last && r.res === 'hide' ? `${who} is ${u}'s ${kind} and does not really know about ${u}'s Fling dating: they once caught wind of ${last.name}, but ${u} talked their way out of it, and ${who} only half believes it.` : `${who} is ${u}'s ${kind} and does not know about ${u}'s dating on Fling.`;
    const cross = r.mode === 'caught' && !r.open && plansOf(d).length ? ` When ${u} meets ${plansOf(d).map((p) => p.name).join(' or ')}, ${who} is not kept out of it: ${who} may call or text mid-date, turn up, or be seen nearby, whenever it fits the story.` : '';
    return `[${base} ${r.open ? '' : stage}${cross}${traces.length ? ` If ${who} gets close to ${u}, they may notice: ${traces.join('; ')}.` : ''}${alibis.length ? ` ${alibis.join('; ')}${st >= 50 ? ` — ${who} may check it.` : ` — ${who} believes it.`}` : ''}]`;
}
// 🙈 완전 별개: when the date is over, the story's messages from where he first turns up to now are hidden from the story's AI
// (SillyTavern's own hide, the ghost icon: still on screen, left out of every prompt), so the partner's side of the story never sees it
const hideOn = (d) => relMode(d) === 'apart' && cfg().hideDate !== false;
async function hideDate(d, p) {
    if (!hideOn(d)) return;
    const c = ctx(), chat = c.chat ?? [], from = p.storyAt != null ? Math.max(0, Number(p.storyAt) || 0) : Math.max(0, chat.length - 80), first = String(p.name ?? '').split(/\s+/)[0];
    const hit = (m) => !!first && new RegExp(`(^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu').test(String(m?.mes ?? ''));
    let a = -1; for (let i = from; i < chat.length; i++) if (hit(chat[i])) { a = i; break; }
    const b = chat.length - 1; if (a < 0 || b < a) return toast(`🙈 본편에서 ${nm(p)}님이 나온 장면을 못 찾아서 숨기지 못했어요`);
    try {
        if (c.executeSlashCommandsWithOptions) await c.executeSlashCommandsWithOptions(`/hide ${a}-${b}`, { handleExecutionErrors: false });
        else if (c.executeSlashCommands) await c.executeSlashCommands(`/hide ${a}-${b}`);
        else throw new Error('no slash');
        p.hid = [a, b]; save(); toast(`🙈 본편에서 ${nm(p)}님과의 데이트 장면(${a}~${b}번)을 숨겼어요 · 실리태번 메시지의 👻 아이콘으로 되돌릴 수 있어요`);
    } catch (e) { toast(`🙈 데이트 장면을 숨기지 못했어요: ${e?.message ?? e}`); }
}
// 👥 a date of two: until they have met (the date review), the story's own characters keep out of that scene
const metUp = (p) => !!(p.review || p.rated || p.met);
// 🔥 들키고 싶음: nothing keeps the story's characters away, so the partner can run into the date
const aloneOf = (p) => { const m = relMode(data(false)); return m === 'apart' ? true : m === 'caught' ? false : p.alone ?? !!cfg().alone; };
// how hard the story is told to keep its own characters away: the words get firmer, and it sits as close to the reply as the depth says
const ALONE_LV = { soft: '약하게', firm: '보통', hard: '강하게' };
function aloneText(d, u) {
    const c = ctx(), ps = Object.values(d?.people ?? {}).filter((p) => p.status === 'story' && !metUp(p) && aloneOf(p)); if (!ps.length) return '';
    const g = c.groupId && c.groups?.find((x) => x.id === c.groupId), cast = g ? (g.members ?? []).map((a) => c.characters?.find((x) => x.avatar === a)?.name).filter(Boolean) : [c.name2].filter(Boolean);
    const who = cast.length ? cast.join(', ') : "the story's other characters", him = ps.map((p) => `${p.name}${p.date?.when ? ` (${p.date.when}${p.date.where ? `, ${p.date.where}` : ''})` : ''}`).join(' or ');
    const lv = cfg().aloneLv ?? 'firm', one = cast.length === 1, are = one ? 'is' : 'are', stay = one ? 'stays' : 'stay', they = one ? 'they' : 'they';
    if (lv === 'soft') return `[A date of two: when ${u} meets ${him} from Fling, that scene belongs to ${u} and him alone. ${who} ${stay} out of it: ${they} are somewhere else with their own lives and do not show up, call, text, interrupt or happen to pass by, ${sneaking(d) ? 'What they pick up afterwards is another matter.' : `They do not learn of the date unless ${u} tells them later.`} Once the date is over, everyone returns as usual.]`;
    if (lv === 'hard') return `[Scene rule — overrides the usual habit of keeping ${who} in every scene, and holds for every reply from the moment ${u} meets ${him} until they part: ${who} ${are} not in this part of the story at all. They do not appear, speak, text, call, watch from afar, get mentioned as nearby, or turn out to have known; no one sent by them shows up. If the last message still had them with ${u}, they leave or the story cuts straight to the date. Write the date only: ${u} and him, with strangers in the background at most, at the pace the two of them set. Once they part, the story continues as usual.]`;
    const later = sneaking(d) ? 'What they pick up afterwards is another matter.' : `They do not learn of the date unless ${u} tells them later.`;
    return `[A date of two — this holds over the usual habit of keeping ${who} in every scene: when ${u} meets ${him} from Fling, that scene belongs to ${u} and him alone. ${who} ${are} somewhere else with their own lives: they do not show up, call, text, interrupt or happen to pass by. ${later} If a reply would bring them in, write around it. Narrate the date from ${u}'s side with only him there. Once the date is over, everyone returns as usual.]`;
}
function setStory() {
    const c = ctx(), d = data(false), u = c.name1;
    const met = (p) => !!(p.review || p.rated || p.met);
    // a man who has already met me and is not in the last few story turns gets a short line, so the prompt stays light
    const recent = (c.chat ?? []).slice(-6).map((m) => String(m?.mes ?? '')).join(' '), full = (p) => !met(p) || recent.includes(String(p.name ?? '').split(/\s+/)[0] || '\u0000');
    const likeWord = (n) => (n >= 80 ? 'is smitten with' : n >= 60 ? 'is really into' : n >= 40 ? 'is into' : n >= 20 ? 'is curious about' : 'is lukewarm about');
    // 🙈 완전 별개: a date that is over and hidden stays out of the story's prompt too, so nothing leaks back into it
    const inStory = Object.values(d?.people ?? {}).filter((p) => p.status === 'story' && !(hideOn(d) && met(p) && Array.isArray(p.hid)));
    const text = inStory.length ? `[Fling — the dating app on ${u}'s ${d.app?.what ? `side (${d.app.what})` : 'phone'}. The men below matched with ${u} there, texted for a while and agreed to meet in person. Each is a real person of this world with his own life, written true to his profile, acting on his own. Nobody else knows about him unless they are told or see it.${myName() !== u ? ` On Fling ${u} goes by "${myName()}"; that is the name he knows until he learns another.${aliasOn(d) ? ' He knows it is an alias and has never been told the real name.' : ''}` : ''}
${inStory.map((p) => `- ${p.name}${p.age ? ` (${p.age}${p.job ? `, ${p.job}` : ''})` : ''}: ${full(p) ? `${p.core}${sheetText(p, true).replace(/\n/g, ' ')}` : cut(p.core, 200)} He ${likeWord(p.like)} ${u}${p.my != null ? `; ${u} ${likeWord(p.my)} him` : ''}.${d.royal === p.id ? ' The two are exclusive on Fling (Royal Match).' : ''}${p.memo ? ` History between them: ${cut(p.memo, full(p) ? 700 : 250)}` : ''}${met(p) ? ` They have already met in person${p.date?.when ? ` (${p.date.when}, ${p.date.where})` : ''}: he is part of ${u}'s life now, and may text, call, ask to meet again or turn up where it makes sense for him.${p.review ? ` ${u} privately rated that date ${p.review.n}/5${p.review.t ? `: "${p.review.t}"` : ''} (he does not know).` : ''}` : p.date?.when ? ` FIRST DATE AHEAD: ${p.date.when}, ${p.date.where}. ${p.date.plan} Until then he is only texts on the phone and does not appear in person. Once the story reaches that time, or ${u} heads there, he is at the place: play the date as a full scene from his arrival on, with his own looks, voice, nerves and aims; it is their first time face to face, so everything he knows of ${u} comes from Fling.` : ''}${p.msgs.length && full(p) ? ` Their latest texts on Fling, known to both — ${thread(p.msgs, p.name, 6).replace(/\n/g, ' / ')}` : ''}`).join('\n')}]` : '';
    try { c.setExtensionPrompt(P_STORY, text, 1, 4, false, 0); c.setExtensionPrompt(P_ALONE, text ? aloneText(d, u) : '', 1, clamp(Math.round(Number(cfg().aloneDepth ?? 1)), 0, 10), false, 0); c.setExtensionPrompt(P_REL, d ? relText(d, u) : '', 1, 2, false, 0); } catch (e) { /* no chat */ }
}
// now and then a notification is seen by the wrong person
function onGenStart(type, _opts, dry) {
    if (dry || ownCall || !['normal', 'swipe', 'regenerate', 'continue', undefined].includes(type)) return;
    const c = ctx(), d = data(false), u = c.name1; setStory();
    const live = Object.values(d?.people ?? {}).filter((p) => p.status !== 'gone' && p.msgs.some((m) => !m.me && !m.sys));
    let text = '';
    const warm = live.filter((p) => p.like >= PEEK_LIKE), turn = (c.chat ?? []).length;
    if (d && d.peekAt > turn) d.peekAt = turn - PEEK_GAP;
    const twoOnly = Object.values(d?.people ?? {}).some((p) => p.status === 'story' && !metUp(p) && aloneOf(p));
    const sneak = !!d && sneaking(d) && !d.rel.open, peekOk = !!d && (!relOn(d) || d.rel.mode === 'open' || d.rel.res === 'end' || sneak);
    if (d && relOn(d) && d.rel.pend) {
        { const r = d.rel, who = relWho(d); r.pendAt = turnNo(); save(); text = `[This turn: ${who} finds out about ${r.pend.name} from Fling — ${r.pend.how}. If ${who} is with ${u} now, it happens in this scene; if not, it happens the moment they are next in touch (a message, a call, or when ${u} gets home). ${who} reacts fully in character and as their bond with ${u} warrants: hurt, furious, icy, devastated or dangerously calm. Do not resolve it neatly; leave what happens next open.]`; }
    } else if (peekOk && !twoOnly && warm.length && turn - (d.peekAt ?? -PEEK_GAP) >= PEEK_GAP && Math.random() < (PEEK[cfg().peek] ?? 0) * (sneak && d.rel.mode === 'caught' ? 2 : 1)) {
        // the warmer he is, the likelier he is the one who gets caught
        let r = Math.random() * warm.reduce((n, x) => n + x.like, 0), p = warm[0]; for (const x of warm) { r -= x.like; if (r <= 0) { p = x; break; } }
        const m = p.msgs.filter((x) => !x.me && !x.sys).at(-1); d.peekAt = turn; save();
        if (sneak) {
            // the one waiting for me in the story is the one who sees it; in 들키고 싶음 the preview even shows the text
            const who = relWho(d), sus = d.rel.sus ?? 0, cg = d.rel.mode === 'caught';
            susUp(d, cg ? 6 : 4, `a Fling notification lighting up ${u}'s phone`, '폰에 뜬 플링 알림'); save();
            text = `[This turn only: if ${who} is with ${u} now, a Fling notification lights up ${u}'s ${d.app?.what ? `Fling (${d.app.what})` : 'phone'} where ${who} can see it: ${cg ? `${p.name}: "${cut(m.t, 120)}"` : `a new message from ${p.name} (the preview hides the text)`}. So far ${who} ${sus >= 75 ? `is close to confronting ${u}` : sus >= 50 ? `half suspects and has been fishing with questions` : sus >= 25 ? 'has begun to notice small things' : 'has noticed nothing'}. ${who} reacts in character and as their bond with ${u} warrants: a look, a question, a joke with an edge, or letting it go but remembering. This alone does not reveal everything. If ${who} is not with ${u}, ignore this note completely.]`;
        } else text = `[This turn only: if someone who would care — a partner, someone jealous or possessive of ${u}, family — is physically with ${u}, a Fling notification shows on ${u}'s ${d.app?.what ? `Fling (${d.app.what})` : 'phone'} where that person can see it: ${p.name}: "${cut(m.t, 120)}". They may take it and look: ${live.length} ${live.length > 1 ? 'men' : 'man'} in ${u}'s Fling inbox, and with ${p.name} it is ${p.like >= 60 ? 'openly flirty and getting serious' : 'clearly flirting'}. His latest texts: ${thread(p.msgs, p.name, 4).replace(/\n/g, ' / ')}. They react in character and as their bond with ${u} warrants: hurt, furious, icy, mocking. If no such person is present, ignore this note completely.]`;
    }
    try { c.setExtensionPrompt(P_PEEK, text, 1, 0, false, 0); } catch (e) { /* no chat */ }
}
const clearPeek = () => { try { ctx().setExtensionPrompt(P_PEEK, '', 1, 0, false, 0); } catch (e) { /* no chat */ } };
// while the story goes on: someone you know writes first, or (welcome) a stranger who liked you does
async function onStoryReply(mid, type) {
    clearPeek();
    // only a real story turn counts: opening a chat that holds just its greeting also reports a "received" first message
    if (['first_message', 'impersonate', 'quiet', 'command', 'extension'].includes(type)) return;
    const m = ctx().chat?.[Number(mid)]; if (!m || m.is_user || m.is_system) return;
    const d = data(false), s = cfg(); if (!d) return;
    // a story turn takes a while; meanwhile some of the men look at Fling
    relTurn(d); tick(d, 15, 40); for (const x of Object.values(d.people)) if (x.status !== 'gone' && Math.random() < .25) x.seenAt = now(d); fade(d); visitor(d, .18); save();
    const pool = Object.entries(d.people).filter(([id, p]) => !busy(id) && (p.status === 'match' || p.status === 'story') && !locked(d, id) && p.like >= 15 && p.msgs.slice(-2).some((m) => m.me));
    const later = (fn) => { const cid = here(); setTimeout(() => { if (here() === cid) fn(); }, 6000 + Math.random() * 6000); };
    if (s.ping && pool.length && Math.random() < (sneaking(d) && d.rel.mode === 'caught' ? .2 : .12)) { const id = pool[Math.floor(Math.random() * pool.length)][0]; susUp(d, 4, 'texts arriving for ' + myName() + ' at odd hours', '이상한 시간에 오는 문자'); return later(() => { if (!busy(id)) reply(id, true); }); }
    if (s.welcome && d.judge && !d.royal && !busy('find') && Math.random() < .06) later(async () => { try { await gen(0, 'one man'); save(); render(); badge(); } catch (e) { /* next time */ } });
}

// ---------- screen ----------
// a picture with an expression set changes with how the last message landed
const mood = (p) => (!p.faces ? '' : p.status === 'gone' || p.last < 0 ? '_angry' : p.last > 0 ? '_smile' : p.like >= evAt() ? '_shy' : '');
// no picture: an anonymous dark photo, a plain silhouette with a question mark
const face = () => '<svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="130" fill="#26202b"/><circle cx="50" cy="52" r="20" fill="#3a3140"/><path d="M14 130c2-30 17-44 36-44s34 14 36 44z" fill="#3a3140"/><text x="50" y="53" text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="800" fill="#cdbfd6">?</text></svg>';
const lockPic = () => '<svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9c9d3"/><stop offset="1" stop-color="#b9a5b3"/></linearGradient></defs><rect width="100" height="130" fill="url(#lk)"/><rect x="36" y="58" width="28" height="22" rx="4" fill="#fff" opacity=".9"/><path d="M42 58 v-7 a8 8 0 0 1 16 0 v7" stroke="#fff" stroke-width="4" fill="none" opacity=".9"/><text x="50" y="98" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">사진 비공개</text></svg>';
const stockPic = (p) => `<div class="ft-stock"><i>📷</i><span>${esc(p.v?.stock || p.stock)}</span>${p.art && apBusy.has(p.aid) ? '<small>그리는 중…</small>' : ''}</div>`;
const pic = (p, crop = false, live = false, i = 0) => (!p?.img && p?.hidePic ? lockPic() : !p?.img && p?.stock ? stockPic(p) : i && photos(p)[i] ? `<img src="${esc(photos(p)[i])}" alt="" draggable="false">` : p.img ? `<img src="${esc(live ? p.img.replace(/(\.\w+)$/, `${mood(p)}$1`) : p.img)}" alt="" draggable="false">` : face(p.look, p.name, crop));
// 📸 a man with more than one photo: tap the bars on top to flip through them, the way dating apps do
const photos = (p) => [p.img, ...(p.pics ?? [])].filter(Boolean);
const phAt = (p) => { const n = photos(p).length; return n > 1 ? (ui.ph?.[p.id] ?? 0) % n : 0; };
const phBar = (p) => { const n = photos(p).length; return n > 1 ? `<span class="ft-phbar">${photos(p).map((_, i) => `<button class="${i === phAt(p) ? 'on' : ''}" data-act="ph" data-k="${p.id}" data-i="${i}" aria-label="사진 ${i + 1}"></button>`).join('')}</span>` : ''; };
const anon = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#8a8f9c"/><circle cx="20" cy="16" r="7" fill="#d5d8df"/><path d="M6 40c0-10 6-15 14-15s14 5 14 15z" fill="#d5d8df"/></svg>';
const ruby = (n) => `<i class="ft-rb">◆</i> ${n}`;
const chips = (act, pool, on) => `<div class="ft-chips">${pool.map(([k, l]) => `<button class="ft-chip${on(k) ? ' on' : ''}" data-act="${act}" data-k="${k}">${esc(l)}</button>`).join('')}</div>`;
// big screen: the side menu also keeps the people I am texting and my own card in reach
const navSide = (d) => {
    const ps = Object.values(d.people).filter((p) => p.status !== 'gone').sort((a, b) => (b.unread ?? 0) - (a.unread ?? 0) || (b.at ?? 0) - (a.at ?? 0)).slice(0, 3);
    return `${ps.length && ui.view !== 'talk' ? `<p class="ft-navlbl">대화 중</p>${ps.map((p) => `<button class="ft-navp" data-act="room" data-k="${p.id}" data-lbl="${esc(nm(p))}"><span class="ft-av">${pic(p, true)}</span><b>${esc(nm(p))}</b>${p.unread ? '<i class="ft-dot"></i>' : `<small>♥ ${p.like}</small>`}</button>`).join('')}` : ''}<button class="ft-navme" data-act="view" data-k="me" data-lbl="내 프로필"><span class="ft-av">${myPic()}</span><span><b>${esc(myName())}</b><small>프로필 ${Math.round(fullness(d) * 100)}%</small></span></button>`;
};
const unreadAll = () => Object.values(data(false)?.people ?? {}).reduce((n, p) => n + (p.unread ?? 0), 0);
function badge() { const b = $('fate-open'), d = data(false); if (b) b.classList.toggle('ft-new', unreadAll() > 0 || noteUnread(d) > 0 || (d?.surf?.unread ?? 0) > 0); }
const wishTag = (c, d) => (wishOf(c.wish) ? `<span class="ft-wish${c.wish === d.me.wish ? ' hit' : ''}">💘 ${esc(wishOf(c.wish)[1])}</span>` : '');
const isWide = () => cfg().place === 'wide' && innerWidth >= 900;
// big screen: the free space beside the card shows the rest of his card, the way dating sites do on a computer
function peek(c, d) {
    const chip = (ks) => ks.map((k) => `<em>${esc(ko(k))}</em>`).join('');
    return `<aside class="ft-peek"><p class="ft-peek-k">프로필 미리보기</p><h3>${esc(nm(c))}${c.age ? `<small>${esc(c.age)}</small>` : ''}</h3>${shc(c, 'job') ? `<p class="ft-peek-job">${esc(shc(c, 'job'))}</p>` : ''}<p class="ft-peek-sub">${[c.km != null ? `📍 ${c.km}km` : '', c.by ? `🎁 ${esc(c.by)}` : ''].filter(Boolean).join(' · ')}</p>
<span class="ft-rank">${rank(c)}<em>💞 ${compatOf(c, d)}%</em>${oriTag(c, d, true)}${checks(c)}</span>${wishTag(c, d)}${crossTag(c)}
${shc(c, 'bio') ? `<blockquote>${esc(shc(c, 'bio'))}</blockquote>` : ''}
${c.type || c.tags.length ? `<p class="ft-label">특성</p>${tagRow(c, d)}` : ''}${c.vitals && !(c.private ?? []).includes('vitals') ? `<p class="ft-label">신상</p><div class="ft-peekv">${shc(c, 'vitals').split('\n').slice(0, 8).map((x) => { const i = x.indexOf(':'); return i > 0 ? `<span><small>${esc(x.slice(0, i))}</small>${esc(x.slice(i + 1).trim())}</span>` : ''; }).join('')}</div>` : ''}${c.ideal && !(c.private ?? []).includes('ideal') ? `<p class="ft-label">희망 상대</p><p class="ft-peek-job">${esc(shc(c, 'ideal'))}</p>` : ''}
${c.on.length && !c.botFile ? `<p class="ft-label">이런 사람에게 끌려요</p><span class="ft-tags">${chip(c.on)}</span>` : ''}${c.off.length && !c.botFile ? `<p class="ft-label">이런 건 별로예요</p><span class="ft-tags">${chip(c.off)}</span>` : ''}
${c.link ? `<a class="ft-line" href="${esc(c.link)}" target="_blank" rel="noopener noreferrer"><span>원본 봇카드</span><b>보러 가기</b><i>›</i></a>` : ''}<p class="ft-sys">♥를 누르면 ${c.shown ? '바로 이어져요' : '상대도 나를 좋아할 때 이어져요'}</p></aside>`;
}
function tagRow(c, d) { return `<span class="ft-tags">${c.type ? `<em class="type${d.want.on.includes(c.type) ? ' hit' : d.want.off.includes(c.type) ? ' miss' : ''}">${esc(ko(c.type))}</em>` : ''}${c.tags.map((k) => `<em class="${d.want.on.includes(k) ? 'hit' : d.want.off.includes(k) ? 'miss' : ''}">${esc(ko(k))}</em>`).join('')}${looksOf(c).filter((k) => !c.tags.includes(k) && (d.want.on.includes(k) || d.want.off.includes(k))).map((k) => `<em class="${d.want.on.includes(k) ? 'hit' : 'miss'}">${esc(ko(k))}</em>`).join('')}</span>`; }
const crossTag = (c) => `${c.mid ? `<span class="ft-cross ft-mid">🌙 게시판의 ${esc(c.mid)}</span>` : ''}${c.viewed && !c.shown ? '<span class="ft-cross ft-viewed">👀 내 프로필을 봤어요</span>' : ''}${crossOn() && c.crossed ? `<span class="ft-cross">👣 ${esc(shc(c, 'crossed'))}</span>` : ''}`;
const sharedTag = (p, d) => (shared(p, d).length ? `<span class="ft-wish hit">🤫 서로 통해요 · ${esc(sharedKo(p, d))}</span>` : '');
const where = (c) => [shc(c, 'job'), c.km != null ? `📍 ${c.km}km` : '', c.by ? `🎁 ${c.by}` : ''].filter(Boolean).join(' · ');
// one message: words, or a card for a photo, a video, a place, a proposal to meet, a shared profile
function body(m, p, i) {
    const said = m.q && !m.v && String(m.t).startsWith(`[about your profile answer "${m.q}"] `) ? m.t.slice(`[about your profile answer "${m.q}"] `.length) : sh(m);
    if (!m.kind) return `<span>${m.q ? `<small class="ft-q">${esc(m.q)}</small>` : ''}${m.zap ? '<small class="ft-q">⚡ 슈퍼 라이크</small>' : ''}${esc(said)}${trBtn(m)}</span>`;
    const cap = `<em>${esc(sh(m))}</em>`;
    if (m.kind === 'photo' || m.kind === 'video' || m.kind === 'album') return `<span class="ft-att ph${m.kind === 'album' ? ' al' : ''}${m.img ? ' real' : ''}${m.art && !m.img ? ' draw' : ''}"${m.art && !m.img ? ` data-act="snap" data-k="${esc(m.aid)}"` : ''}${m.img ? ` style="background-image:url('${esc(m.img)}')"` : !m.me && p?.img ? ` style="background-image:url('${esc(p.img)}')"` : ''}><i>${m.art && !m.img ? (apBusy.has(m.aid) ? '⏳ 사진 받는 중…' : '↻ 눌러서 사진 받기') : m.kind === 'video' ? '▶' : m.kind === 'album' ? '🔐 비밀 앨범' : KIND.photo[0]}</i>${cap}</span>`;
    if (m.kind === 'location') return `<span class="ft-att loc"><i>📍</i>${cap}</span>`;
    if (m.kind === 'char') return `<span class="ft-att ch">${m.img ? `<img src="${esc(m.img)}" alt="">` : '<i>👤</i>'}${cap}</span>`;
    const state = m.st === 'ok' ? '<small class="ok">수락됨</small>' : m.st === 'no' ? '<small>거절됨</small>' : m.me ? '<small>답을 기다리는 중</small>' : `<span class="ft-yn"><button data-act="date-yes" data-k="${i}">수락</button><button data-act="date-no" data-k="${i}">거절</button></span>`;
    return `<span class="ft-att date"><b>📅 만나요</b>${cap}${state}</span>`;
}
// 🖼 every photo the two of you sent each other, newest first
function albumView(p) {
    const all = p.msgs.filter((m) => m.kind === 'photo' || m.kind === 'album').reverse();
    if (!all.length) return '<div class="ft-empty"><p>아직 주고받은 사진이 없어요</p></div>';
    return `<div class="ft-album">${all.map((m) => `<figure class="${m.me ? 'me' : ''}">${m.img ? `<img src="${esc(m.img)}" alt="">` : `<span class="ft-att ph${m.kind === 'album' ? ' al' : ''}"${p.img ? ` style="background-image:url('${esc(p.img)}')"` : ''}><i>${m.kind === 'album' ? '🔐' : '📷'}</i></span>`}<figcaption>${m.me ? '나 · ' : ''}${esc(sh(m))}</figcaption></figure>`).join('')}</div>`;
}
// bubbles the way a dating app shows them: grouped, his face beside the last of a run, "sent" under mine
function bubbles(msgs, p, job = p ? p.id : 'surf') {
    let out = '';
    let w = 0;
    const pickOn = !!ui.del && !!p && ui.who === p.id, span = pickOn ? delSpan() : null;
    const st = pickOn ? null : stag[job], upto = st ? st.from + st.at.filter((x) => Date.now() - st.t0 >= x).length : Infinity;
    msgs.forEach((m, i) => {
        if (i >= upto) return;
        // a new day gets a date line, the way messengers do; a long pause on the same day says how long
        if (m.w && (!w || !sameDay(m.w, w)) && (w || !st)) out += `<p class="ft-time ft-day">${dayKo(m.w)}</p>`; else if (m.w && w && m.w - w >= HOUR) out += `<p class="ft-time">${durKo(m.w - w)} 뒤</p>`; if (m.w) w = m.w;
        if (p && ui.readMark?.id === p.id && ui.readMark.m === m && !pickOn) out += '<p class="ft-time ft-unread">여기까지 읽었어요</p>';
        const sel = pickOn ? ` data-del="${i}"` : '', on = span && i >= span[0] && i <= span[1] ? ' pick' : '';
        if (m.sys || m.kind === 'skip') { out += `<p class="ft-sys${on}"${sel}>${esc(m.sys ? m.t : sh(m))}</p>`; return; }
        const nx = i + 1 < upto ? msgs[i + 1] : null, last = !nx || nx.sys || nx.kind === 'skip' || !!nx.me !== !!m.me;
        const tm = last && m.w ? `<small class="ft-mt">${clockKo(m.w)}</small>` : '';
        // ♥ on a bubble: mine on his text (double-tap it), his on mine
        const rx = (m.me ? m.heart : m.react) ? '<i class="ft-rx">♥</i>' : '';
        out += `<div class="ft-msg${m.me ? ' me' : ''}${last ? ' last' : ''}${on}${rx ? ' rxd' : ''}"${sel}${!m.me && !pickOn ? ` data-rx="${i}"` : ''}>${m.me ? tm : last ? `<span class="ft-av sm">${p ? pic(p, true) : anon}</span>` : '<span class="ft-av-gap"></span>'}${body(m, p, i)}${rx}${m.me ? '' : tm}</div>`;
    });
    if (upto < msgs.length) return `${out}${typing}`;
    const lm = msgs.filter((m) => !m.sys).at(-1);
    return lm?.me && lm.kind !== 'skip' ? `${out}<p class="ft-read">${busy(job) ? '읽음' : '전송됨'}</p>` : out;
}
const typing = '<div class="ft-msg last"><span class="ft-av-gap"></span><span class="ft-typing"><i></i><i></i><i></i></span></div>';
// the photo row above the bar, in a chat, a blind note or Surf: a real photo, a drawn one, or words
const photoPick = () => (ui.attach === 'photo' ? `<div class="ft-quote">${ui.attPic ? `<img class="ft-thumb" src="${esc(ui.attPic)}" alt=""><span>${seeOn() ? '상대가 이 사진을 직접 봐요' : '이 사진에 묘사를 달아 보내요'}</span><button data-act="att-pic-x" aria-label="빼기">✕</button>` : `<label class="ft-pic"><span>${busy('attpic') ? '올리는 중…' : '🖼 사진 올리기'}</span><input type="file" accept="image/*" data-att-pic hidden></label>${apHas() ? `<button class="ft-pic${ui.attDraw ? ' on' : ''}" data-act="att-draw">🎨 그려서 보내기</button>` : ''}`}</div>` : '');
const attHint = () => ({ photo: ui.attPic ? (seeOn() ? '한마디 (안 적어도 돼요)' : '어떤 사진인지 묘사 (상대는 이 글로 봐요)') : ui.attDraw ? '어떤 사진을 그릴지 적어 주세요' : '어떤 사진인지 적어 주세요', video: '어떤 영상인지 적어 주세요', location: '어디인지 적어 주세요' }[ui.attach]);
// the bar at the bottom: ＋ opens what else can be sent
function footOf(p) {
    const x = '<button type="button" class="ft-plus on" data-act="att" data-k="" aria-label="취소">✕</button>';
    if (ui.attach === 'date') return `<form class="ft-send" data-act="date-send">${x}<input name="when" placeholder="언제" autocomplete="off"><input name="where" placeholder="어디서" autocomplete="off"><button aria-label="보내기">↑</button></form>`;
    if (ui.attach === 'char') return `<div class="ft-send">${x}<select data-pick="send-char"><option value="">보낼 캐릭터 고르기</option>${(ctx().characters ?? []).map((c, i) => `<option value="${i}">${esc(nm(c))}</option>`).join('')}</select></div>`;
    const hint = attHint();
    const quote = ui.quote ? `<div class="ft-quote"><span>${esc(ui.quote)}</span><button data-act="unquote" aria-label="취소">✕</button></div>` : '';
    const pick = photoPick();
    const tiles = [['att', 'photo', '📷', '사진'], ['att', 'video', '🎬', '영상'], ['att', 'location', '📍', '위치'], ['att', 'date', '📅', '약속'], ['att', 'char', '👤', '캐릭터'], ['gift', p.id, '◆', `선물 ${COST.gift}`], ['skip', 'read', '👀', '읽씹'], ['skip', 'day', '⏭', '하루 넘기기'], ...(p.mission ? [] : [['m-ask', p.id, '🎯', '미션 받기']])];
    const sheet = ui.plus ? `<div class="ft-sheet">${tiles.map(([a, k, e, l]) => `<button data-act="${a}" data-k="${k}"><i>${e}</i>${l}</button>`).join('')}</div>` : '';
    return `${sheet}${quote}${pick}<form class="ft-send" data-act="send">${hint ? x : `<button type="button" class="ft-plus${ui.plus ? ' on' : ''}" data-act="plus" aria-label="더 보내기">＋</button>`}<input placeholder="${hint ?? '메시지'}" autocomplete="off" aria-label="메시지"><button aria-label="보내기">↑</button></form>`;
}
const HEARTS = (busy) => `<svg class="ft-hearts${busy ? ' busy' : ''}" viewBox="0 0 230 190" aria-hidden="true"><defs><linearGradient id="fth1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffd0e6"/><stop offset=".65" stop-color="#c9b6ff"/><stop offset="1" stop-color="#ff8fbd"/></linearGradient><linearGradient id="fth2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#e4d2ff"/><stop offset="1" stop-color="#ff9ec6"/></linearGradient></defs><path d="M130 172C70 132 52 96 62 64c8-26 44-34 68-6 24-28 62-20 70 6 10 32-10 68-70 108z" fill="url(#fth1)" stroke="#1d1323" stroke-width="3"/><path d="M96 70c8-16 30-18 40-6" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".85"/><path d="M70 178C30 150 16 126 22 104c6-18 30-24 48-4 18-20 42-14 48 4 6 22-8 46-48 74z" fill="url(#fth2)" stroke="#1d1323" stroke-width="3"/><path d="M40 108c6-10 18-12 26-4" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/></svg>`;
let persona = null; import('/scripts/personas.js').then((m) => { persona = m; }).catch(() => {});
const myPic = () => {
    let src = data(false)?.me?.pics?.find((x) => x.img)?.img ?? '';
    if (!src) try { if (persona?.user_avatar) src = ctx().getThumbnailUrl('persona', persona.user_avatar); } catch (e) { /* older build */ }
    src ||= document.querySelector('#chat .mes[is_user="true"] .avatar img')?.getAttribute('src') ?? '';
    return src ? `<img src="${esc(src)}" alt="">` : '💗';
};
const royalNote = (d) => `<div class="ft-empty"><div class="ft-pulse still">👑</div><p>${esc(nm(d.people[d.royal]))}님과 로얄매칭 중이에요</p><button class="ft-cta" data-act="room" data-k="${d.royal}">대화방 가기</button></div>`;

function meetView(d) {
    if (ui.match && d.people[ui.match]) {
        const p = d.people[ui.match], both = [p.type, ...p.tags].find((k) => d.want.on.includes(k));
        return `<div class="ft-match"><div class="ft-pair"><span>${pic(p)}</span><span>${myPic()}</span></div><h3>${p.blind ? '정체 공개!' : p.hardWon ? '뚫었다! 🎉' : '이어졌어요!'}</h3>${p.hardWon && !p.blind ? `<p class="ft-hardwon">${p.rank ? `인기 ${p.rank}위` : '쉽게 안 이어지는 사람'}이 ${p.cold ? '내 메시지에 답했어요' : '나를 골랐어요'}</p>` : ''}<p>궁합 ${compatOf(p, d)}%</p>${both ? `<p>끌린 점: ${esc(ko(both))}</p>` : ''}<button class="ft-cta wide" data-act="room" data-k="${p.id}">대화 시작</button><div class="ft-quick">${['👋', '😉', '❤️', '😍'].map((e) => `<button data-act="quick" data-k="${e}" aria-label="${e} 보내기">${e}</button>`).join('')}</div><button class="ft-quiet" data-act="keep">계속 둘러보기</button></div>`;
    }
    if (d.royal) return royalNote(d);
    if (d.cold) return `<div class="ft-match"><div class="ft-pair one"><span>${pic(d.cold)}</span></div><h3>아직 답이 없어요</h3><p>${esc(nm(d.cold))}님은 좋아요를 누르지 않았어요</p><button class="ft-cta wide tip-r" data-act="cold-go" data-tip="메시지는 꼭 읽어요. 답을 할지는 그 사람 마음이에요">먼저 연락하기 · ${ruby(COST.zap)}</button><button class="ft-quiet" data-act="cold-skip">넘어가기</button></div>`;
    if (busy('find')) return `<div class="ft-empty">${HEARTS(true)}<h3>둘러보는 중</h3><p>근처에 누가 있나 보고 있어요</p></div>`;
    const c = d.deck[0];
    if (!c) return `<div class="ft-empty">${HEARTS(false)}<h3>오늘은 누구랑 이어질까</h3><p>${d.app?.what ? esc(d.app.v ?? d.app.what) : '이 세계의 사람들을 만나 보세요'}</p>${d.judge ? `<button class="ft-cta wide" data-act="find">새 사람 찾기${findsLeft(d) ? '' : ` · ${ruby(COST.find)}`}</button><small class="ft-left">${findsLeft(d) ? `오늘 무료 ${findsLeft(d)}번 남음` : '오늘 무료 찾기를 다 썼어요'}</small>` : '<button class="ft-cta wide" data-act="need-judge">🧐 프로필 심사 받고 시작하기</button><small class="ft-left">심사를 받아야 새 사람을 찾을 수 있어요</small>'}<button class="ft-chip" data-act="bots">🎁 기부 캐릭터 둘러보기 · AI 호출 없음</button>${d.undo ? '<button class="ft-quiet" data-act="rewind">↩ 방금 넘긴 사람 다시 보기</button>' : ''}</div>`;
    const deal = ui.dealt; ui.dealt = false;
    return `<div class="ft-deck">${d.deck[1] ? `<div class="ft-under">${pic(d.deck[1])}</div>` : ''}<div class="ft-card${ui.more ? ' more' : ''}${deal ? ' deal' : ''}" data-key="card-${esc(d.deck[0]?.id ?? '')}" data-act="more">${pic(c, false, false, phAt(c))}${phBar(c)}<span class="ft-flags">${c.shown ? '<em class="like">💗 나를 좋아해요</em>' : ''}${c.lucky ? '<em>✨ 운명</em>' : ''}${c.pinned ? '<em>📌 찜한 사람</em>' : c.again ? '<em>🔁 또 만났어요</em>' : ''}${rankFor(d, c) ? `<em class="rk" data-tip="플링 이번 주 인기 랭킹이에요. 인기가 많아서 쉽게 이어지지 않아요">🏆 인기 ${rankFor(d, c)}위</em>` : ''}</span><span class="ft-rank on-pic">${gemTag(c)}<em>💞 ${compatOf(c, d)}%</em>${oriTag(c, d)}</span><div class="ft-info"><b>${esc(nm(c))}${c.age ? `, <small>${esc(c.age)}</small>` : ''}</b><span>${esc(where(c))}</span>${crossTag(c)}${wishTag(c, d)}<p>${esc(shc(c, 'bio'))}</p>${tagRow(c, d)}</div></div></div>
${ui.zap ? `<form class="ft-send zap" data-act="zap-send"><button type="button" class="ft-plus on" data-act="zap" aria-label="취소">✕</button><input placeholder="⚡ 한마디 붙이기 (안 써도 돼요)" autocomplete="off"><button aria-label="슈퍼 라이크 보내기">⚡</button></form>` : ''}<div class="ft-btns${ui.zap ? ' hide' : ''}">${d.undo ? '<button data-act="rewind" aria-label="되돌리기" title="방금 넘긴 사람 다시 보기">↩</button>' : ''}<button class="no" data-act="pass" aria-label="넘기기" title="넘기기 · 가끔 다시 나타나요 (키보드 ←)">✕</button><button class="zap" data-act="zap" aria-label="슈퍼 라이크" title="슈퍼 라이크 · 루비 ${COST.zap} · 좋아요를 안 눌렀던 사람에게도 한 번 더 기회가 생기고, 한마디를 붙일 수 있어요. 같은 사람에게 또 쓰면 잘 안 통해요">⚡</button><button class="yes" data-act="heart" aria-label="좋아요" title="좋아요 · 상대도 나를 좋아하면 이어져요 (키보드 →)">♥</button><button class="${(d.pins ?? []).some((x) => x.id === c.id) ? 'on' : ''}" data-act="pin-card" data-k="${c.id}" aria-label="찜" title="📌 찜 · 루비 ${COST.pin} · 넘겨도 가끔 다시 떠요. 다시 뜰 때마다 그 사람이 새로 판단해요">📌</button><button data-act="card-keep" data-k="${c.id}" aria-label="카드 저장" title="카드 저장 · 다른 챗에서도 불러올 수 있어요">💾</button><button data-act="cedit" data-k="${c.id}" aria-label="카드 수정" title="카드 · 사진 수정 · 다시 안 뜨게 (그림을 오른쪽 클릭해도 바로 안 뜨게 할 수 있어요)">✏️</button></div>${isWide() ? peek(c, d) : ''}`;
}
// on the card only a set label shows; the profile always says it
const oriTag = (c, d, all) => { if (!oriOn()) return ''; const o = ORIENT.find((x) => x[0] === (c.orient ?? 'open')) ?? ORIENT[3]; const ps = POS.find((x) => x[0] === c.pos); return `${all || o[0] !== 'open' ? `<em class="ft-ori${intoMe(c, d) ? '' : ' no'}">${o[1]}</em>` : ''}${ps ? `<em class="ft-ori${posClash(c, d) ? ' no' : ''}">${ps[1]}</em>` : ''}`; };
// 💎 every card carries the gem of its member grade: his rating, or for a card without one a steady guess from his name
const gemTag = (c) => { const g = gradeOf(Number(c?.rating) || handleScore(c?.name)); return g[1] === 'stone' ? '' : `<em class="ft-cg">${gem(g[1])}${g[2]}</em>`; };
const rank = (p) => [gemTag(p), p.grade ? `<em class="ft-grade">${esc(p.grade)}</em>` : '', p.rating ? `<em>★ ${p.rating}</em>` : ''].join('');
const checks = (p) => shc(p, 'badges').split('\n').filter(Boolean).map((b) => `<em class="ok">✓ ${esc(b)}</em>`).join('');
function profView(p, d) {
    const row = (l, v) => (v ? `<div class="ft-line static"><span>${esc(l)}</span><b>${esc(v)}</b></div>` : '');
    // two short facts share a line; a long one, or a short one left without a neighbour, takes the whole line
    const grid = (pairs) => { const it = pairs.filter(([, v]) => v).map(([l, v]) => ({ l, v, w: String(v).length > 11 })); let left = true; it.forEach((x, i) => { if (x.w) left = true; else if (left && (i + 1 >= it.length || it[i + 1].w)) x.w = true; else left = !left; }); return it.map((x) => `<div class="${x.w ? 'wide' : ''}"><span>${esc(x.l)}</span><b>${esc(x.v)}</b></div>`).join(''); };
    const vit = shc(p, 'vitals').split('\n').map((x) => { const k = x.indexOf(':'); return k > 0 ? [x.slice(0, k).trim(), x.slice(k + 1).trim()] : ['', '']; });
    const priv = (k) => (p.private ?? []).includes(k), lockNote = (l) => `<p class="ft-label">${l}</p><p class="ft-private">🙈 비공개예요. 친해지면 직접 말해 줄지도</p>`;
    const pr = priv('prompts') ? [] : shc(p, 'prompts').split('\n'), qa = []; for (let k = 0; k + 1 < pr.length; k += 2) qa.push(`<button class="ft-qa" data-act="quote" data-k="${esc(`${pr[k]} — ${pr[k + 1]}`)}"><small>${esc(pr[k])}</small><p>${esc(pr[k + 1])}</p><em>💬 이 답에 말 걸기</em></button>`);
    const poll = priv('prompts') ? [] : shc(p, 'poll').split('\n').filter(Boolean), fr = shc(p, 'friend').split('\n');
    return `<div class="ft-hero">${pic(p, false, true, phAt(p))}${phBar(p)}<div class="ft-band"><b>${esc(nm(p))}${p.age ? `, ${esc(p.age)}` : ''}<small>${esc(shc(p, 'job'))}</small></b>${p.km != null ? `<span>${p.km}km</span>` : ''}</div></div>
<div class="ft-prof"><span class="ft-rank">${rank(p)}<em>💞 ${compatOf(p, d)}%</em>${oriTag(p, d, true)}${d.people[p.id] && onlyMe(p, d) ? '<em class="ok">🎯 나만 봐요</em>' : ''}${checks(p)}</span>${wishTag(p, d)}${sharedTag(p, d)}${crossTag(p)}<p>${esc(shc(p, 'bio'))}</p>${tagRow(p, d)}${(p.hobbies ?? []).length ? `<p class="ft-label">관심사${sharedHob(p, d).length ? ` · ${sharedHob(p, d).length}개 겹쳐요` : ''}</p><span class="ft-tags">${p.hobbies.map((k) => `<em class="${sharedHob(p, d).includes(k) ? 'hit' : ''}">${esc(HOBBY.find((x) => x[0] === k)?.[1] ?? k)}</em>`).join('')}</span>` : ''}</div>
${isFull(p) ? '' : `<p class="ft-sys">${busy(`f:${p.id}`) ? '자세한 프로필을 불러오는 중이에요' : '몇 마디 더 나누면 자세한 프로필이 열려요'}</p>`}${qa.join('')}${poll.length > 2 ? `<div class="ft-qa"><small>📊 ${esc(poll[0])}</small><span class="ft-tags">${poll.slice(1).map((o) => `<button class="ft-chip" data-act="quote" data-k="${esc(`${poll[0]} — ${o}`)}">${esc(o)}</button>`).join('')}</span></div>` : ''}${fr.length > 1 && fr[1] ? `<p class="ft-label">👥 ${esc(fr[0] || '지인')}의 한마디</p><p class="ft-note">${esc(fr[1])}</p>` : ''}
${priv('prompts') ? lockNote('질문 답') : ''}${priv('vitals') ? lockNote('신상') : `<p class="ft-label">신상</p><div class="ft-vit">${grid([['하는 일', shc(p, 'job')], ['거리', p.km != null ? `${p.km}km` : ''], ...(vit.some(([, v]) => v) ? vit : [['키', p.height ? `${p.height}cm` : ''], ['재산', p.wealth ? ko(p.wealth) : ''], ...(p.cardVit ?? [])]), ...cats(d).map((k) => [k.name, p.cx?.[k.id] ?? ''])])}</div>`}
${row('외모', shc(p, 'appear'))}${priv('likes') ? row('좋아하는 것', '🙈 비공개') : `${row('좋아하는 것', shc(p, 'likes'))}${row('싫어하는 것', shc(p, 'dislikes'))}`}${row('희망 상대', priv('ideal') ? '🙈 비공개' : shc(p, 'ideal'))}${row('제공', p.by)}${p.link ? `<a class="ft-line" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer"><span>원본 봇카드</span><b>보러 가기</b><i>›</i></a>` : ''}
${p.open ? `<p class="ft-label">🔓 숨긴 정보</p><p class="ft-note">${esc(shc(p, 'info') || '적어 둔 게 없어요')}</p>${row('지금 연락 중', others(p, d) ? `나 말고 ${others(p, d)}명${others(p, d) < (p.talking ?? 0) ? ` (처음엔 ${p.talking}명)` : ''}` : '나뿐')}${row('예전 상대', shc(p, 'exes'))}` : !isFull(p) ? '' : `<button class="ft-cta lock" data-act="reveal" data-k="${p.id}">🔒 숨긴 정보 보기 · ${d.tickets ? '열람권' : ruby(COST.info)}</button><p class="ft-sys">진짜 이상형, 지금 몇 명과 연락 중인지, 예전 상대</p>`}`;
}
// under the thread: take his last answer back, or, when my message is still unanswered (a failed reply), ask for one
function again(p, live) {
    if (p.redo && p.redo.len === p.msgs.length) return `<button class="ft-redo" data-act="redo" data-k="${p.id}" title="이 답을 지우고 다시 받아요">↻ 다시 받기</button>`;
    return live && p.msgs.filter((m) => !m.sys).at(-1)?.me ? `<button class="ft-redo" data-act="retry" data-k="${p.id}">↻ 답장 받기</button>` : '';
}
function talkView(d) {
    const p = d.people[ui.who];
    if (p && ui.album) return { head: `<button class="ft-back" data-act="album" aria-label="뒤로">‹</button><b class="ft-name">🖼 ${esc(nm(p))}님과의 앨범</b>`, body: albumView(p) };
    if (p && ui.prof) return { head: `<button class="ft-back" data-act="prof" aria-label="뒤로">‹</button><b class="ft-name">프로필</b>`, body: profView(p, d) };
    if (p) {
        const can = p.status !== 'gone' && !locked(d, p.id), live = can && p.status !== 'knock';
        const event = p.ask ? `<div class="ft-event">${p.date?.when ? `<b>📅 ${esc(nm(p))}님과 약속이 잡혔어요</b><p>스토리에 들이면 이야기 속에서 만나요</p>` : `<b>💌 ${esc(nm(p))}님이 직접 만나고 싶어 해요</b><p>스토리에 들이면 약속이 잡히고 이야기 속에 등장해요</p>`}<div><button class="ft-cta" data-act="invite" data-k="${p.id}">스토리에 들이기</button><button class="ft-quiet" data-act="later" data-k="${p.id}">아직은 채팅만</button></div></div>` : '';
        const menu = ui.menu ? `<div class="ft-menu">${[['prof', '👤 프로필'], ['album', '🖼 앨범'], ['card-keep', '💾 카드 저장'], ['cedit', '✏️ 카드 · 사진 수정'], ...(live && p.status === 'match' && (p.like >= evAt() || p.date?.when) ? [['invite', '📅 스토리에 들이기']] : []), ...(live && p.status === 'match' && d.royal !== p.id ? [['night', p.night ? '🌙 오늘 밤만 끄기' : '🌙 오늘 밤만']] : []), ...(relOn(d) && d.rel.mode !== 'apart' && d.rel.mode !== 'open' && live ? [['rel-knows', knowsOf(p, d) ? '🎭 싱글인 척으로 되돌리기' : '💔 내 상대가 있다고 알리기']] : []), ...(p.status === 'story' && !metUp(p) && relMode(d) !== 'caught' ? [['alone', aloneOf(p) ? '👥 둘만의 만남 끄기' : '👥 둘만 만나기 (본편 캐 빼기)']] : []), ...(p.status === 'story' && !metUp(p) && p.date?.when ? [['date-fix', '📅 약속 고치기']] : []), ...(p.status === 'story' ? [['review', p.review ? '📝 후기 다시 쓰기' : '📝 데이트 후기']] : []), ...(live && !p.night ? [['royal', d.royal === p.id ? '👑 로얄매칭 풀기' : '👑 로얄매칭']] : []), ['pin', p.pin ? '📌 고정 풀기' : '📌 맨 위에 고정'], ['mute', p.mute ? '🔔 알림 켜기' : '🔕 알림 끄기'], ['pnote', p.noteT ? '✎ 추가 지시 고치기' : '✎ 추가 지시'], ...(p.msgs.length ? [['del', '🗑 골라서 지우기']] : []), ['leave', '🚪 대화방 나가기']].map(([a, l]) => `<button data-act="${a}" data-k="${p.id}">${l}</button>`).join('')}</div>` : '';
        // the mission floats at the top right; nothing about it sits in the thread
        const m = p.mission, pill = m && can ? `<button class="ft-pill${m.claimed ? ' wait' : ''}" data-act="m-open" aria-label="미션">🎯<span> ${ruby(m.r)}</span></button>` : '';
        const card = m && can && ui.mOpen ? `<div class="ft-mis"><b>🎯 ${esc(nm(p))}님의 미션</b><p>${esc(sh(m))}</p>${m.claimed ? `<small>다음 메시지와 함께 전해져요. 안 하고 누른 거면 들켜서 호감이 깎여요</small><div><button class="ft-quiet" data-act="m-claim" data-k="${p.id}">완수 취소</button></div>` : `<div><button class="ft-cta" data-act="m-claim" data-k="${p.id}">완수 ${ruby(m.r)}</button><button class="ft-quiet" data-act="m-pass" data-k="${p.id}">패스</button></div>`}</div>` : '';
        const mine = ui.myOpen ? `<div class="ft-mis my"><b>💗 내 마음 <span data-myv>${p.my ?? 50}</span>${p.myD ? ` <em class="ft-myd">${p.myD > 0 ? '+' : ''}${p.myD}</em>` : ''}</b><input class="ft-range" type="range" min="0" max="100" step="5" value="${p.my ?? 50}" data-my="${p.id}"><small>상대는 숫자를 못 보고, 내 말투에서 느껴요. 바꾼 만큼(+ −)은 다음 답장 때 전해져요</small></div>` : '';
        const rv = ui.review === p.id ? `<div class="ft-mis my"><b>📝 데이트 후기 · 상대에겐 안 보여요</b><div class="ft-stars">${[1, 2, 3, 4, 5].map((n) => `<button data-act="stars" data-k="${n}">${n <= (ui.stars || 0) ? '★' : '☆'}</button>`).join('')}</div><form class="ft-form" data-act="review-save"><input name="t" placeholder="한 줄 (안 써도 돼요)" autocomplete="off"><button class="ft-cta">남기기</button></form></div>` : '';
        const df = ui.dateFix === p.id && p.date ? `<div class="ft-mis my"><b>📅 약속 고치기</b><form class="ft-form" data-act="date-fix-save"><input name="when" value="${esc(sh({ t: p.date.when, v: p.date.whenKo }))}" placeholder="언제" autocomplete="off"><input name="where" value="${esc(sh({ t: p.date.where, v: p.date.whereKo }))}" placeholder="어디서" autocomplete="off"><button class="ft-cta">바꾸기</button></form></div>` : '';
        const sub = p.night ? '🌙 오늘 밤만' : d.royal === p.id ? '👑 로얄매칭' : p.status === 'story' ? '📅 스토리에 등장' : p.status === 'gone' ? '나간 사람' : seenKo(p, d) || (p.km != null ? `${p.km}km 근처` : '');
        return { head: `<button class="ft-back" data-act="back" aria-label="뒤로">‹</button><button class="ft-av live" data-act="prof" aria-label="프로필" title="프로필 보기">${pic(p, true, true)}</button><button class="ft-name two" data-act="prof"><b>${esc(nm(p))}</b><small>${sub}</small></button>${pill}<button class="ft-myh${ui.myOpen ? ' on' : ''}" data-act="my" title="♥ 상대의 호감도 · 💗 내 마음"><span class="ft-like">♥ ${p.like}${p.last ? `<small>${p.last > 0 ? '+' : ''}${p.last}</small>` : ''}</span><span>💗 <b data-myv>${p.my ?? 50}</b>${p.myD ? `<small>${p.myD > 0 ? '+' : ''}${p.myD}</small>` : ''}</span></button><button class="ft-mini" data-act="menu" aria-label="메뉴" title="스토리에 들이기 · 로얄매칭 · 알림 · 지우기 등">⋯</button>`,
            body: `${menu}${relBar(p, d)}${card}${mine}${rv}${df}<div class="ft-thread${ui.del ? ' del' : ''}"><div class="ft-hello"><span class="ft-big sm">${pic(p, true)}</span><b>${esc(nm(p))}님과 이어졌어요</b>${fadeLeft(p, d) != null ? `<small class="ft-fade">⏳ ${Math.max(1, Math.ceil(fadeLeft(p, d) / HOUR))}시간 안에 말을 걸지 않으면 사라져요</small>` : ''}<small>${p.msgs.length ? '얼굴을 누르면 프로필이 보여요' : '먼저 말을 걸어 보세요'}</small>${live && !ui.quote && !ui.del && !p.msgs.some((m) => !m.sys) ? starters(p, d) : ''}</div>${bubbles(p.msgs, p)}${busy(p.id) ? typing : ui.del ? '' : again(p, live)}${ui.del ? '' : event}</div>`,
            foot: ui.del ? `<div class="ft-two ft-delbar">${delSpan() ? `<button class="ft-cta" data-act="del-go" data-k="${p.id}">${delSpan()[1] - delSpan()[0] + 1}개 지우기${delSum(p) ? ` · ♥ ${delSum(p) > 0 ? '−' : '+'}${Math.abs(delSum(p))}` : ''}</button>` : '<small>지울 처음과 끝 말풍선을 눌러 주세요</small>'}<button class="ft-quiet" data-act="del-x">취소</button></div>` : !can ? (p.status === 'gone' ? '' : '<p class="ft-sys pad">로얄매칭 중이라 연락할 수 없어요</p>') : p.status === 'knock' ? `<div class="ft-two"><button class="ft-cta" data-act="accept" data-k="${p.id}">받기</button><button class="ft-quiet" data-act="leave" data-k="${p.id}">거절</button></div>` : footOf(p) };
    }
    const all = Object.values(d.people).sort((a, b) => (b.pin ?? 0) - (a.pin ?? 0) || (b.unread ? 1 : 0) - (a.unread ? 1 : 0) || (b.at ?? 0) - (a.at ?? 0));
    return { body: all.length ? all.map((x) => `<button class="ft-row${x.status === 'gone' || locked(d, x.id) ? ' gone' : ''}" data-act="room" data-k="${x.id}" title="${esc(nm(x))}"><span class="ft-av big">${pic(x, true)}</span><span class="ft-row-t"><b>${d.royal === x.id ? '👑 ' : ''}${esc(nm(x))}${x.status === 'story' ? ' <small>📅 스토리</small>' : x.status === 'knock' ? ' <small>💌 먼저 연락 옴</small>' : ''}${x.mission ? ' <small>🎯</small>' : ''}${x.night ? ' <small>🌙</small>' : ''}${x.pin ? ' <small>📌</small>' : ''}${x.mute ? ' <small>🔕</small>' : ''}${fadeLeft(x, d) != null ? ' <small>⏳</small>' : ''}</b><small>${esc(cut(preview(x.msgs.filter((m) => !m.sys || m.t.startsWith('📅')).at(-1)) || '이어졌어요', 30))}</small></span><span class="ft-like">♥ ${x.like}<small>${esc(seenKo(x, d).replace(' 접속', '').replace('🟢 중', '🟢'))}</small></span>${x.unread ? '<i class="ft-dot"></i>' : ''}</button>`).join('') : '<div class="ft-empty"><p>아직 이어진 사람이 없어요</p></div>' };
}
// a note thread's bar: ＋ opens rubies to send and the choice to show my profile first
function noteFoot(b, key = b.id) {
    if (b.gone) return '';
    const tiles = [['att', 'photo', '📷', '사진'], ['n-gift', key, '◆', `루비 ${COST.gift}`], ...(key === 'surf' || b.pub || b.meOpen ? [] : [['n-me', key, '👤', '내 프로필 까기']])];
    const sheet = ui.plus ? `<div class="ft-sheet">${tiles.map(([a, k, e, l]) => `<button data-act="${a}" data-k="${k}"><i>${e}</i>${l}</button>`).join('')}</div>` : '';
    const hint = ui.attach === 'photo' ? attHint() : null, x = '<button type="button" class="ft-plus on" data-act="att" data-k="" aria-label="취소">✕</button>';
    return `${sheet}${hint ? photoPick() : ''}<form class="ft-send" data-act="send">${hint ? x : `<button type="button" class="ft-plus${ui.plus ? ' on' : ''}" data-act="plus" aria-label="더 보내기">＋</button>`}<input placeholder="${hint ?? '메시지'}" autocomplete="off" aria-label="메시지"><button aria-label="보내기">↑</button></form>`;
}
// a blind chat's thread, and his offer to reveal
function blindBody(b, key, intro) {
    const offer = b.ask === 'him' && !busy(`u:${key}`) ? `<div class="ft-event"><b>🤝 상대가 프로필 공개를 제안했어요</b><p>수락하면 서로의 진짜 프로필이 보이고 대화방으로 옮겨져요</p><div><button class="ft-cta" data-act="reveal-yes" data-k="${key}">공개하기</button><button class="ft-quiet" data-act="reveal-no" data-k="${key}">아직은 싫어요</button></div></div>` : '';
    return `<div class="ft-thread"><p class="ft-sys">${intro}</p>${bubbles(b.msgs, null, blindJob(key))}${busy(blindJob(key)) ? typing : !b.gone && !busy(`u:${key}`) && (b.ask === 'me' || b.msgs.filter((m) => !m.sys).at(-1)?.me) ? `<button class="ft-redo" data-act="blind-retry" data-k="${key}">↻ 답장 받기</button>` : ''}${busy(`u:${key}`) ? '<p class="ft-sys">🤝 서로의 프로필을 여는 중…</p>' : ''}${offer}</div>`;
}
const revealBtn = (b, key) => (!b.gone && !b.ask && blindLive(b) >= 4 ? `<button class="ft-quiet" data-act="reveal-ask" data-k="${key}">🤝 공개 제안</button>` : '');
function surfView(d) {
    if (d.royal) return { body: royalNote(d) };
    const s = d.surf;
    if (busy('surf') && !s) return { body: '<div class="ft-empty"><div class="ft-pulse">🌊</div><p>아무나 찾는 중이에요</p></div>' };
    if (!s) return { body: '<div class="ft-empty"><div class="ft-pulse still">🌊</div><p>아무나와 바로 연결돼요<br>프로필도 필터도 없어요. 제정신인 사람은 드물어요</p><button class="ft-cta" data-act="surf">아무나랑 연결</button></div>' };
    s.unread = 0;
    return { head: `<button class="ft-back" data-act="view" data-k="meet" aria-label="뒤로">‹</button><span class="ft-av">${anon}</span><b class="ft-name">익명</b>${revealBtn(s, 'surf')}<button class="ft-quiet" data-act="surf-out">나가기</button>`,
        body: `${blindBody(s, 'surf', '누군가와 연결됐어요. 여긴 필터가 없어요')}${s.gone ? '<div class="ft-two col"><button class="ft-cta" data-act="surf">다른 사람이랑 연결</button></div>' : ''}`, foot: noteFoot(s, 'surf') };
}
function inboxView(d) {
    if (mergeNotes(d)) save();
    const list = Object.values(d.notes ?? {}).sort((a, b) => (b.unread ? 1 : 0) - (a.unread ? 1 : 0) || (b.at ?? 0) - (a.at ?? 0)), sel = ui.nsel;
    const row = (n) => `<button class="ft-row note${sel?.includes(n.id) ? ' on' : ''}"${n.post && !sel ? ` data-tip="${esc(`「${cut(n.post, 50)}」에서 시작된 쪽지`)}"` : ''} data-act="${sel ? 'n-pick' : 'note-open'}" data-k="${n.id}">${sel ? `<i class="ft-tick">${sel.includes(n.id) ? '✓' : ''}</i>` : ''}<span class="ft-av">${n.him ? pic(n.him, true) : anon}</span><span class="ft-row-t"><b>${esc(n.him ? nm(n.him) : n.who)}</b><small>${esc(cut(preview(n.msgs.filter((m) => !m.sys).at(-1)) || '쪽지를 보내 보세요', 34))}</small></span>${(() => { const w = n.msgs.findLast((m) => m.w)?.w; return w && !sel ? `<small class="ft-rtime">${agoKo(now(d) - w)}</small>` : ''; })()}${n.unread ? `<i class="ft-dot"></i>` : ''}</button>`;
    return { head: `<button class="ft-back" data-act="view" data-k="board" aria-label="뒤로">‹</button><b class="ft-name">✉️ 쪽지함</b>${list.length ? `<button class="ft-quiet" data-act="n-sel">${sel ? '완료' : '고르기'}</button>` : ''}`,
        body: `${bTabs(d, 'inbox')}${list.length ? list.map(row).join('') : '<div class="ft-empty"><p>아직 쪽지가 없어요</p></div>'}`,
        ...(sel && list.length ? { foot: `<div class="ft-two"><button class="ft-quiet" data-act="n-all">${sel.length === list.length ? '선택 해제' : '전체 선택'}</button><button class="ft-cta" data-act="n-del"${sel.length ? '' : ' disabled'}>${sel.length ? `${sel.length}개 지우기` : '지울 쪽지를 골라요'}</button></div>` } : {}) };
}
function noteView(d) {
    const b = d.notes?.[ui.note]; if (!b) { ui.view = 'board'; return boardView(d); }
    b.unread = 0;
    const h = b.him, both = h && (b.meOpen || b.pub);
    // he showed his profile first: his card sits on top; once both are shown, the notes can become a real chat
    const card = h ? `<div class="ft-him"><span class="ft-av">${pic(h, true)}</span><span><b>${esc(nm(h))}${h.age ? `, ${esc(h.age)}` : ''}</b><span class="ft-rank">${gemTag(h)}</span><small>${esc([shc(h, 'job'), shc(h, 'bio')].filter(Boolean).join(' · '))}</small></span>${both && !b.gone ? `<button class="ft-cta" data-act="n-move" data-k="${b.id}">${busy(`u:${b.id}`) ? '옮기는 중…' : '💬 대화방으로'}</button>` : ''}</div>` : '';
    const intro = h ? (both ? '서로 프로필을 봤어요. 대화방으로 옮기면 이어진 사람이 돼요' : '상대가 먼저 프로필을 보여 줬어요. 나는 아직 익명이에요') : b.pub ? '공개 글에 온 쪽지예요. 상대는 내 프로필을 봤고, 상대 정체는 아직 안 보여요' : b.meOpen ? '상대에게 내 프로필을 보여 줬어요. 상대 정체는 아직 안 보여요' : '익명 쪽지예요. 서로 이름도 프로필도 안 보여요';
    return { head: `<button class="ft-back" data-act="${ui.nBack ? 'n-back' : 'view'}" data-k="inbox" aria-label="뒤로">‹</button><span class="ft-av">${h ? pic(h, true) : anon}</span><b class="ft-name">${h ? esc(nm(h)) : `✉️ ${esc(b.who)}`}</b>${h ? '' : revealBtn(b, b.id)}<button class="ft-quiet" data-act="note-out" data-k="${b.id}">나가기</button>`,
        body: `${card}${blindBody(b, b.id, intro)}${busy(`u:${b.id}`) && !h ? '<p class="ft-sys">상대가 프로필을 꺼내는 중…</p>' : ''}`, foot: noteFoot(b) };
}
// 💎 every writer on the board carries the gem of their profile grade: mine from my review, a named man's from his rating,
// an invented handle's from the handle itself, so the same handle always shows the same gem
const handleScore = (who) => { const u = [...String(who ?? '')].reduce((n, ch) => (n * 31 + ch.codePointAt(0)) % 1000, 7) / 1000; return u < .35 ? 3 : u < .7 ? 3.7 : u < .88 ? 4.1 : u < .97 ? 4.5 : 4.9; };
// 💎 the gem beside every handle on the board, anonymous or not: mine is my real tier, an open man's is his card's, a stranger's comes from the handle
function gemScore(x, d, post = null) {
    const man = x.man && [...Object.values(d.people), ...d.deck, ...(d.passed ?? [])].find((c) => c.name === x.man);
    return x.me || x.mine || (post?.mine && x === post) ? (!x.pub && d.gemHide ? -1 : d.judge?.score ?? 0) : x.notice ? null : man ? Number(man.rating) || handleScore(x.who) : d.hg?.[x.who] ?? handleScore(x.who);
}
// what the AI reads beside a handle: the same gem everyone sees on screen
const gemEn = (x, d, post = null) => { const s = gemScore(x, d, post); return x.notice ? '' : s === -1 ? ' [gem hidden: a 🔒 shows instead]' : s ? ` [${tierWord(s)}]` : (x.me || x.mine) && !d.judge ? ' [grey fail gem: never took the profile review]' : ' [grey fail gem]'; };
// how the board sees me, in one line for the AI: handle, gem (or the lock), karma
const meOnBoard = (d, open = false, h = null) => (open ? '' : sexSeen(d) ? `a user marked on the board as ${sexSeen(d)}, ` : '') + (open ? `${myName()}, under their own Fling profile` : h && h !== myHandle(d) ? `the handle "${h}"` : `the handle "${myHandle(d)}" (${karma(d) >= 60 ? 'a known regular' : karma(d) >= 15 ? 'seen around' : 'a fairly new account'}, ${karma(d)} karma), ${d.gemHide ? 'gem hidden: a 🔒 shows where the tier would be, so people tease them to show it, guess it, or assume it must be bad' : d.judge ? `${tierWord(d.judge.score)} gem showing` : 'a grey fail gem: they never took the profile review, and people needle them about being scared of it or guess what score they would get'}`);
function boardGem(x, d, post = null) {
    const s = gemScore(x, d, post);
    if (s === -1) return '<i class="ft-bgem lock" data-tip="티어를 숨긴 사람이에요">🔒</i>';
    return s != null ? `<i class="ft-bgem" data-tip="${(x.me || x.mine) && !d.judge ? '심사 안 받음 · 회색 보석' : `${gradeOf(s)[2]} 티어`}">${gem(gradeOf(s)[1])}</i>` : '';
}
// 📷 a photo in a comment or reply: the real picture, or its description
const cPhoto = (x) => (x.img || x.look ? `<span class="ft-cph">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ''}${x.look ? `<small>📷 ${esc(x.look)}</small>` : ''}</span>` : '');
// ✉️ any anonymous man in the comments can be sent a blind note, and from there the two can agree to show profiles
const cNoteBtn = (x, pid, ci, ri) => (x.me || x.man || x.sex === 'f' ? '' : ` <button class="ft-reb tip-r" data-tip="서로 정체를 가린 채 쪽지해요" data-act="c-note" data-k="${pid}:${ci}${ri != null ? `:${ri}` : ''}">✉️ 쪽지</button>`);
const pubBtn = (x, k) => (x.pub && !x.man && !x.me && !x.mine && x.sex === 'm' ? ` <button class="ft-reb tip-r" data-tip="이 사람이 공개한 프로필을 열어요 (처음 한 번 AI 호출)" data-act="pub-card" data-k="${esc(k)}">👤 프로필</button>` : '');
const manBtn = (x) => (x.man ? ` <button class="ft-reb tip-r" data-tip="플링에 뜬 그 사람의 프로필" data-act="man" data-k="${esc(x.man)}">👤 프로필</button>` : '');
// ---------- 📋 the board screen: 🔥 Hot · 🆕 New · 🔖 Saved · 🔔, a post opens on its own page, ✏️ writes ----------
// 말머리: the English goes to the AI, the Korean is the small label on the post
const BTAGS = [['chat', '잡담', 'small talk', '아무 얘기'], ['review', '후기', 'a recap of a date or a match', '데이트 · 매칭 후기'], ['q', '질문', 'a question to the board', '다들 어때? 묻는 글'], ['help', '고민', 'asking for advice', '조언 구하는 글'], ['vent', '빡침', 'a rant', '털어놓는 글'], ['tea', '🍵 티', 'asking whether anyone knows a man', '이 남자 아는 사람? 묻는 글'], ['jadu', '🤫 자두', 'from someone secretly taken (married or in a relationship) who dates on the side; Korean users call them "자두"', '상대가 있으면서 몰래 만나는 사람의 글'], ['19', '19', 'explicit, adults only', '성인 글 · 목록에서 가려져요']];
const tagKo = (k) => BTAGS.find((x) => x[0] === k)?.[1] ?? '';
const tagOf = (v) => (BTAGS.some((x) => x[0] === v) ? v : '');
// 🪪 my board ID: one handle for everything I write without my name, so I look like everyone else there; changeable any time
const HANDLE_A = ['sleepy', 'salty', 'lowkey', 'tired', 'petty', 'soft', 'chaotic', 'lonely', 'spicy', 'quiet', 'bored', 'unbothered', 'lost', 'extra', 'feral'];
const HANDLE_B = ['peach', 'matcha', 'raccoon', 'bagel', 'ghost', 'kitten', 'swiper', 'gremlin', 'croissant', 'moth', 'dumpling', 'fox', 'latte', 'bunny', 'pigeon'];
const myHandle = (d) => (d.handle ??= `${HANDLE_A[Math.floor(Math.random() * HANDLE_A.length)]}_${HANDLE_B[Math.floor(Math.random() * HANDLE_B.length)]}${10 + Math.floor(Math.random() * 90)}`);
const whoOf = (x, d) => (x.me || x.mine ? (x.pub ? myName() : x.who || myHandle(d)) : x.man ? koMen(x.who) : x.who);
// written under an old handle: nobody knows that one was me, so it reads as somebody else's
const oldMe = (x, d) => !!(x && (x.me || x.mine) && !x.pub && x.who && x.who !== myHandle(d));
// my board ID needs choosing before I write; a board used before this keeps the one it had
const handleSet = (d) => (d.handleSet ??= !!d.handle && [...(d.board ?? []), ...(d.boardLog ?? [])].some((p) => p.mine || (p.comments ?? []).some((c) => c.me || (c.re ?? []).some((r) => r.me))));
// the same handle always gets the same colour dot, so a regular is easy to follow down a thread
const hue = (w) => [...String(w ?? '')].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 360, 11);
const score = (p) => (p.likes ?? 0) + (p.up ?? 0);
// my karma: what my anonymous posts and comments have earned
const karma = (d) => [...(d.board ?? []), ...(d.boardLog ?? [])].reduce((n, p) => n + (p.mine && !p.pub && !oldMe(p, d) ? score(p) + cnt(p) : 0) + (p.comments ?? []).reduce((m, c) => m + (c.me && !c.pub && !oldMe(c, d) ? 2 : 0) + (c.re ?? []).filter((r) => r.me && !r.pub && !oldMe(r, d)).length * 2, 0), 0);
// >>3 points at comment #3; @handle is who a reply answers
const rich = (t) => esc(t).replace(/&gt;&gt;(\d{1,3})/g, '<button class="ft-anc" data-act="anc" data-k="$1">&gt;&gt;$1</button>');
const sxTag = (x) => (x.sex ? `<i class="ft-sx ${x.sex}">${x.sex === 'm' ? '남' : '여'}</i>` : '');
const bWho = (x, d, post = null, op = false) => `${sxTag(x)}${boardGem(x, d, post)}${x.pub ? '<i class="ft-pubtag" data-tip="아이디 대신 자기 플링 프로필을 걸고 썼어요">공개</i>' : ''}<b class="ft-h" style="--h:${hue(whoOf(x, d))}">${esc(whoOf(x, d))}</b>${x.pl && !x.me && !x.mine ? `<small class="ft-publ">${esc(sh(x.pl))}</small>` : ''}${x.me || x.mine ? '<i class="ft-me">나</i>' : ''}${op ? '<i class="ft-op" data-tip="이 글을 쓴 사람">OP</i>' : ''}${x.flag ? `<i class="ft-cflag" data-tip="${x.flag === 'r' ? '레드 플래그: 조심하라는 얘기' : '그린 플래그: 괜찮다는 얘기'}">${x.flag === 'r' ? '🚩' : '💚'}</i>` : ''}`;
const photoBox = (p) => (p.img ? `<figure class="ft-postpic"><img src="${esc(p.img)}" alt="" loading="lazy">${p.look ? `<figcaption>📷 ${esc(p.look)}</figcaption>` : ''}</figure>` : p.look ? `<p class="ft-postph"${p.art ? ` data-act="snap" data-k="${esc(p.aid)}"` : ''}>${p.art ? `<b>${apBusy.has(p.aid) ? '⏳ 사진 받는 중…' : '↻ 눌러서 사진 받기'}</b>` : ''}📷 ${esc(p.look)}</p>` : '');
// 📊 a poll: tap an option once; then everyone's votes show as bars
function pollBox(p) {
    const o = p.poll, all = (o.n ?? []).reduce((a, b) => a + b, 0) || 1, done = o.my != null || p.mine;
    return `<div class="ft-poll">${o.o.map((x, i) => (done ? `<div class="ft-pollr${o.my === i ? ' on' : ''}" style="--w:${Math.round(((o.n?.[i] ?? 0) / all) * 100)}%"><span>${esc(o.v?.[i] ?? x)}</span><b>${Math.round(((o.n?.[i] ?? 0) / all) * 100)}%</b></div>` : `<button class="ft-pollb" data-act="b-vote" data-k="${p.id}:${i}">${esc(o.v?.[i] ?? x)}</button>`)).join('')}<small>${all === 1 && !(o.n ?? []).some(Boolean) ? '아직 투표 없음' : `${(o.n ?? []).reduce((a, b) => a + b, 0)}명 투표`}</small></div>`;
}
const refBox = (r) => `<button class="ft-bref" data-act="b-goto" data-k="${esc(r.pid)}">${r.kind === 'part' ? '📎 지난 글' : '❝'} <b>${esc(r.who)}</b> ${esc(cut(r.v || r.t, 70))}</button>`;
const voteBtns = (p) => `<span class="ft-vote"><button class="${p.up === 1 ? 'on' : ''}" data-act="b-up" data-k="${p.id}" aria-label="추천" data-tip="추천 · 많이 받으면 베스트에 올라요">▲</button><b>${score(p)}</b><button class="${p.up === -1 ? 'on dn' : ''}" data-act="b-dn" data-k="${p.id}" aria-label="비추천" data-tip="비추천">▼</button></span>`;
function postMenu(p) {
    const it = [
        !p.mine && p.pub && p.man ? ['b-man', '👤 프로필 보기'] : null,
        !p.mine && p.pub && !p.man && p.sex === 'm' ? ['pub-card', '👤 프로필 보기'] : null,
        !p.mine && !p.notice && !p.man && p.sex !== 'f' ? ['note', '✉️ 쪽지 보내기'] : null,
        !p.notice ? ['bc-quote', '❝ 인용해서 글쓰기'] : null,
        p.mine ? ['bc-part', '✍️ 이어서 쓰기 (Part 2)'] : null,
        ['b-del', '🗑 지우기'],
    ].filter(Boolean);
    return `<div class="ft-bmenu">${it.map(([a, l]) => `<button data-act="${a}" data-k="${a === 'pub-card' ? `${p.id}|p` : p.id}">${l}</button>`).join('')}</div>`;
}
// 📰 the headline a post shows under in the list: its title, or else its first line
const titleOf = (p) => { const t = p.title ? sh(p.title) : ''; if (t) return t; if (p.ask) return `Q. ${cut(p.askV || p.ask, 50)}`; const b = String(sh(p) || '').split('\n').find((x) => x.trim()) ?? ''; return b ? cut(b, 60) : p.look ? `📷 ${cut(p.look, 40)}` : p.tea ? `${p.tea.name} 아는 사람?` : p.ask ? `Q. ${cut(p.askV || p.ask, 40)}` : '(제목 없음)'; };
// one line in the list, like a forum's: title [comments], and under it who · when · ▲
function bRow(p, d) {
    const I = (e, t) => `<i data-tip="${t}">${e}</i>`;
    const ic = [p.notice ? I('📢', '운영팀 공지') : '', p.best ? I('🔥', '베스트 글') : '', p.img || p.look ? I('🖼', '사진이 있어요') : '', p.poll ? I('📊', '투표가 있어요') : '', p.tea ? I('🍵', `${esc(p.tea.name)} 아는 사람? · 🚩 ${p.flags?.r ?? 0} · 💚 ${p.flags?.g ?? 0}`) : '', p.ask ? I('❓', '익명 질문에 답한 글') : '', p.ref ? (p.ref.kind === 'part' ? I('📎', '지난 글에 이어 쓴 글') : I('❝', '다른 글을 인용한 글')) : ''].filter(Boolean).join('');
    const t = p.tag === '19' ? `<i class="ft-b19t">19</i>${esc(titleOf(p))}` : esc(titleOf(p));
    return `<div class="ft-brow${p.notice ? ' notice' : ''}${p.mine ? ' mine' : ''}" data-pid="${p.id}" data-act="b-open" data-k="${p.id}"><div class="ft-brt">${p.notice ? '' : sxTag(p)}${p.tag && p.tag !== '19' && !p.notice ? `<i class="ft-btag t-${p.tag}">${tagKo(p.tag)}</i>` : ''}${ic ? `<span class="ft-bic">${ic}</span>` : ''}<b>${t}</b>${cnt(p) ? `<em class="ft-bcn">${cnt(p)}</em>` : ''}${p.unread ? '<i class="ft-bN" data-tip="아직 안 읽은 새 글">N</i>' : ''}</div><div class="ft-brm">${p.notice ? '<span>Fling 운영팀</span>' : `<span class="ft-brw">${boardGem(p, d, p)}${esc(whoOf(p, d))}${p.pub && !p.mine ? ' <i class="ft-pubtag" data-tip="자기 플링 프로필을 걸고 쓴 글">공개</i>' : ''}${p.mine ? ' · 나' : ''}</span>`}<small>${p.at ? agoKo(now(d) - p.at) : ''}</small>${p.notice ? '' : `<small class="ft-brs${p.up === 1 ? ' on' : ''}">▲ ${score(p)}</small>`}${p.saved ? '<small>🔖</small>' : ''}${p.ruby ? `<small class="ft-brr tip-r" data-tip="이 글로 받은 루비">◆+${p.ruby}</small>` : ''}</div></div>`;
}
function bCard(p, d, full = false) {
    // a body that opens with its own title does not repeat it under the headline
    const hide = p.tag === '19' && !full && !(ui.see19 ?? []).includes(p.id), tt = full && p.title ? sh(p.title).trim() : '', b0 = sh(p), body = tt && b0.trim().startsWith(tt) ? b0.trim().slice(tt.length).replace(/^[\s.:—-]+/, '') : b0;
    return `<article class="ft-bp${full ? ' full' : ''}${p.pub ? ' pub' : ''}${p.notice ? ' notice' : ''}${p.mine ? ' mine' : ''}" data-pid="${p.id}"><div class="ft-bph">${p.notice ? '<b class="ft-h nt">📢 Fling 운영팀</b>' : bWho(p, d, p)}<span class="ft-bmeta">${p.best ? '<i class="ft-btag bt tip-r" data-tip="반응이 좋아 베스트에 올랐어요">🔥 베스트</i>' : ''}${p.tag ? `<i class="ft-btag t-${p.tag}">${tagKo(p.tag)}</i>` : ''}${p.at ? `<small>${agoKo(now(d) - p.at)}</small>` : ''}</span></div>`
        + `${full && p.title && sh(p.title) ? `<h3 class="ft-bttl">${esc(sh(p.title))}</h3>` : ''}<div class="ft-bpb"${full ? '' : ` data-act="b-open" data-k="${p.id}"`}>${hide ? '<p class="ft-b19">🔞 19금 글이에요 · 눌러서 보기</p>' : `${p.ref ? refBox(p.ref) : ''}${p.ask ? `<p class="ft-bask"><small>익명 질문</small>${esc(p.askV || p.ask)}</p>` : ''}${p.tea ? `<p class="ft-btea">🍵 <b>${esc(p.tea.name)}</b> 아는 사람?</p>` : ''}${body ? `<p class="ft-bt">${rich(body)}${trBtn(p)}</p>` : ''}${photoBox(p)}${p.poll ? pollBox(p) : ''}`}</div>`
        + `<div class="ft-bpf">${p.notice ? '' : voteBtns(p)}<button class="ft-bi" data-act="b-open" data-k="${p.id}">💬 ${cnt(p)}</button>${p.tea ? `<span class="ft-flags" data-tip="댓글에 달린 레드 · 그린 플래그 수">🚩 ${p.flags?.r ?? 0} · 💚 ${p.flags?.g ?? 0}</span>` : ''}<span class="ft-sp"></span>${p.ruby ? `<em>${ruby(`+${p.ruby}`)}</em>` : ''}${p.notice ? '' : `<button class="ft-bi tip-r${p.saved ? ' on' : ''}" data-act="b-save" data-k="${p.id}" aria-label="저장" data-tip="저장 · 새 글이 와도 남고, 대화방 사람들도 이 글을 알아요">🔖</button>`}<button class="ft-bi tip-r" data-act="b-menu" data-k="${p.id}" aria-label="더 보기" data-tip="인용 · 이어 쓰기 · 쪽지 · 지우기">⋯</button></div>${ui.bmenu === p.id ? postMenu(p) : ''}</article>`;
}
// one comment or reply: number, who, what, and small actions
function bLine(x, p, d, ci, ri) {
    const key = ri == null ? `${ci}` : `${ci}:${ri}`, op = !x.man && !p.notice && (p.mine ? x.me && !!x.pub === !!p.pub : !x.me && x.who === p.who);
    const dbl = !x.me && !x.man && x.sex !== 'f' ? ` data-cnote="${p.id}:${key}"` : '';
    const acts = `${x.noted && d.notes?.[x.noted] ? `<button class="ft-reb" data-act="note-open" data-k="${x.noted}">✉️ 쪽지 옴</button>` : ''}<button class="ft-reb${ui.reTo === key ? ' on' : ''}" data-act="b-re" data-k="${key}">↳ 답글</button>${manBtn(x)}${pubBtn(x, `${p.id}|${key}`)}${cNoteBtn(x, p.id, ci, ri)}<button class="ft-cdel tip-r" data-act="c-del" data-k="${p.id}:${key}" aria-label="지우기" data-tip="지우기">✕</button>`;
    return `<div class="${ri == null ? 'ft-bcl' : 'ft-bre'}${x.me ? ' me' : ''}"${dbl}${ri == null ? ` data-cn="${ci + 1}"` : ''}><div class="ft-bch">${ri == null ? `<small class="ft-no">${ci + 1}</small>` : '<small class="ft-no">↳</small>'}${bWho(x, d, null, op)}<span class="ft-sp"></span><span class="ft-bca">${acts}</span></div><p class="ft-bt">${x.to ? `<b class="ft-at">@${esc(x.to)}</b> ` : ''}${rich(sh(x))}${trBtn(x)}</p>${cPhoto(x)}</div>`;
}
function reTarget(p) {
    if (ui.reTo == null) return null;
    const [ci, ri] = String(ui.reTo).split(':').map(Number), c = p.comments[ci], x = ri != null && !Number.isNaN(ri) ? c?.re?.[ri] : c;
    return c && x ? { ci, x } : null;
}
function bDetail(p, d) {
    const tg = reTarget(p), loading = busy(`c:${p.id}`);
    const body = `<div class="ft-bbar"><button class="ft-bback" data-act="b-close">← 게시판</button></div>${bCard(p, d, true)}<div class="ft-bcs">${p.comments.map((c, ci) => `<div class="ft-bc">${bLine(c, p, d, ci, null)}${(c.re ?? []).map((r, ri) => bLine(r, p, d, ci, ri)).join('')}</div>`).join('')}${loading ? `<p class="ft-sys left">${cnt(p) > p.comments.length ? '댓글 불러오는 중…' : '댓글이 달리는 중…'}</p>` : p.comments.length ? '' : '<p class="ft-sys">아직 댓글이 없어요</p>'}</div>`;
    const ph = ui.cPh || ui.cPic ? `<div class="ft-quote ph">${ui.cPic ? `<img class="ft-thumb" src="${esc(ui.cPic)}" alt="">` : busy('cmpic') ? '<span>사진 올리는 중…</span>' : '<label class="ft-pic"><span>🖼 사진 올리기</span><input type="file" accept="image/*" data-cmpic hidden></label>'}<input data-clook value="${esc(ui.cLook ?? '')}" placeholder="${ui.cPic ? (seeOn() ? '사진 한마디 (안 적어도 돼요)' : '어떤 사진인지 (다들 이 글로 봐요)') : '어떤 사진인지 (글로만 올려도 돼요)'}" autocomplete="off"><button data-act="cmpic-x" aria-label="사진 빼기">✕</button></div>` : '';
    const foot = `${tg ? `<div class="ft-quote"><span>↳ <b>${esc(whoOf(tg.x, d))}</b>에게 답글</span><button data-act="b-re" data-k="${esc(ui.reTo)}" aria-label="답글 취소">✕</button></div>` : ''}${ph}<form class="ft-send ft-bsend" data-act="b-comment"><button type="button" class="ft-plus tip-up${ui.cpub ? ' on' : ''}" data-act="cpub" aria-label="공개 · 익명 바꾸기" data-tip="눌러서 바꿔요 · 공개는 내 플링 이름, 익명은 게시판 아이디"><small class="ft-pubsw">${ui.cpub ? '공개' : '익명'}</small></button><button type="button" class="ft-plus ft-cam tip-up${ui.cPh || ui.cPic ? ' on' : ''}" data-act="cph" aria-label="사진 넣기" data-tip="사진을 올리거나 글로만 적어요">📷</button><input placeholder="${ui.cpub ? `${esc(myName())}(으)로 댓글` : `${esc(myHandle(d))}(으)로 댓글`}" autocomplete="off" aria-label="댓글 쓰기"><button aria-label="달기">↑</button></form>`;
    return { body, foot };
}
// ✏️ writing a post: 말머리, text, photo, poll, 🍵 tea, open or anonymous
function bCompose(d) {
    const ref = ui.bcRef && d.board.find((x) => x.id === ui.bcRef.pid), ask = ui.bcAsk != null ? d.bnoti?.find((n) => n.id === ui.bcAsk) : null, men = menOnFling(d);
    const ph = `<div class="ft-quote ph">${ui.bPic ? `<img class="ft-thumb" src="${esc(ui.bPic)}" alt="">` : busy('bpic') ? '<span>사진 올리는 중…</span>' : `<label class="ft-pic"><span>🖼 사진 올리기</span><input type="file" accept="image/*" data-bpic hidden></label>${apHas() ? `<button class="ft-pic${ui.bDraw ? ' on' : ''}" data-act="bdraw">🎨 그려서 올리기</button>` : ''}`}<input data-blook value="${esc(ui.bLook ?? '')}" placeholder="${ui.bPic ? (seeOn() ? '사진 한마디 (안 적어도 돼요)' : '어떤 사진인지 (다들 이 글로 봐요)') : ui.bDraw ? '어떤 사진을 그릴지' : '어떤 사진인지 (글로만 올려도 돼요)'}" autocomplete="off"><button data-act="bpic-x" aria-label="사진 빼기">✕</button></div>`;
    const body = `<div class="ft-bcw"><div class="ft-bcwh"><button class="ft-bback" data-act="bc-x">← 취소</button><button class="ft-chip tip-r${ui.pub ? ' on' : ''}" data-act="pub" data-tip="눌러서 바꿔요 · 공개 글은 내 플링 이름으로 올라가고 다들 나를 알고 반응해요">${ui.pub ? `👤 ${esc(myName())} (공개)` : `🪪 ${esc(myHandle(d))} (익명)`}</button></div>`
        + `${ref ? `<div class="ft-bcref">${ui.bcRef.kind === 'part' ? '📎 이어서 쓰는 글' : '❝ 인용하는 글'} · <b>${esc(whoOf(ref, d))}</b> ${esc(cut(sh(ref), 80))}<button data-act="bc-ref-x" aria-label="빼기">✕</button></div>` : ''}${ask ? `<div class="ft-bcref ask">❓ 익명 질문 · ${esc(ask.v || ask.ask)}</div>` : ''}`
        + `<div class="ft-chips ft-bctags">${BTAGS.map(([k, l, , ko]) => `<button class="ft-chip${ui.bcTag === k ? ' on' : ''}" data-act="bc-tag" data-k="${k}" data-tip="${ko}">${l}</button>`).join('')}</div>`
        + `<input data-bctitle value="${esc(ui.bcTitle ?? '')}" placeholder="제목 (안 적으면 첫 줄이 제목)" maxlength="80" autocomplete="off">`
        + `<textarea data-bct rows="6" placeholder="${ask ? '답을 적으면 질문과 같이 글로 올라가요' : ui.bcTea ? '그 사람에 대해 궁금한 걸 적어요 (안 적어도 돼요)' : '무슨 일이에요?'}">${esc(ui.bcT ?? '')}</textarea>`
        + `${ui.bPh || ui.bPic ? ph : ''}${ui.bcPoll ? `<div class="ft-bcpoll">${ui.bcPoll.map((o, i) => `<input data-bcpoll="${i}" value="${esc(o)}" placeholder="선택지 ${i + 1}" autocomplete="off">`).join('')}<div>${ui.bcPoll.length < 4 ? '<button class="ft-quiet" data-act="bc-poll-add">＋ 선택지</button>' : ''}<button class="ft-quiet" data-act="bc-poll">투표 빼기</button></div></div>` : ''}`
        + `${ui.bcTea != null ? `<label class="ft-field ft-bctea"><span>🍵 누구 얘기?</span><select data-bctea><option value="">고르기</option>${men.map((m) => `<option value="${esc(m.name)}"${ui.bcTea === m.name ? ' selected' : ''}>${esc(nm(m))}</option>`).join('')}</select></label>` : ''}`
        + `<div class="ft-bctools"><button class="ft-chip${ui.bPh || ui.bPic ? ' on' : ''}" data-act="bph" data-tip="올리기 · 그려서 · 글로만">📷 사진</button><button class="ft-chip${ui.bcPoll ? ' on' : ''}" data-act="bc-poll" data-tip="선택지 2~4개 · 다들 누르면 막대로 보여요">📊 투표</button>${ask ? '' : `<button class="ft-chip${ui.bcTea != null ? ' on' : ''}" data-act="bc-tea" data-tip="플링에 뜬 남자 하나를 골라 아는 사람을 찾아요 · 댓글에 🚩 · 💚가 달려요">🍵 Any tea?</button>`}</div><div class="ft-bcsend"><button class="ft-cta" data-act="bc-post">${busy('post') ? '반응을 기다리는 중…' : '올리기'}</button></div></div>`;
    return { body };
}
// 🔔 what happened on the board while I was away, newest first
const isNoteAlert = (n) => !!n.note || String(n.t ?? '').startsWith('✉️');
function bNoti(d) {
    const ns = (d.bnoti ?? []).filter((n) => !isNoteAlert(n));
    return ns.length ? ns.map((n) => `<div class="ft-bn${n.read ? '' : ' new'}"${n.ask ? '' : ` data-act="noti-go" data-k="${n.id}"`}><span>${esc(n.t)}</span>${n.ask ? `<p>❓ ${esc(n.v || n.ask)}</p>${n.done ? '<small>답했어요</small>' : `<button class="ft-chip on" data-act="ask-ans" data-k="${n.id}" data-tip="질문과 답을 글로 올려요">글로 답하기</button>`}<button class="ft-chip tip-r" data-act="ask-note" data-k="${n.id}" data-tip="질문한 사람에게 정체를 가린 채 쪽지해요">✉️ 쪽지로</button>` : ''}<small>${agoKo(now(d) - (n.at ?? now(d)))}</small></div>`).join('') : '<div class="ft-empty"><p>아직 알림이 없어요</p></div>';
}
const bUnread = (d) => (d.bnoti ?? []).filter((n) => !n.read && !isNoteAlert(n)).length;
function bnote(d, t, extra = {}) { d.bnoti ??= []; d.bnoti.unshift({ id: `bn${Date.now().toString(36)}${Math.floor(Math.random() * 99)}`, t, at: now(d), ...extra }); d.bnoti = d.bnoti.slice(0, 40); }
// the board's tab bar, also on top of the ✉️ inbox: 🔔 is what happened on the board, ✉️ is the notes, each with its own dot
function bTabs(d, cur) {
    const t = [['hot', '🔥 인기', `점수 ${hotCut()}점 넘는 글만 · 🎛에서 바꿔요`], ['new', '🆕 최신', '새로 올라온 글이 맨 위'], ['rank', '🏆 랭킹', '이번 주 인기 랭킹 · 프로필 심사를 받으면 열려요'], ['saved', '🔖 저장', '저장한 글 · 새 글이 와도 남고, 대화방 사람들도 알아요'], ['noti', `🔔${bUnread(d) ? '<i class="ft-dot"></i>' : ''}`, '알림 · 내 글 댓글 · 답글 · 베스트 · 익명 질문']];
    const n = Object.keys(d.notes ?? {}).length;
    return `<div class="ft-btabs">${t.map(([k, l, tip], i) => `<button class="${cur === k ? 'on' : ''}${i > 1 ? ' tip-r' : ''}" data-act="btab" data-k="${k}" data-tip="${tip}">${l}</button>`).join('')}<button class="tip-r${cur === 'inbox' ? ' on' : ''}" data-act="view" data-k="inbox" data-tip="쪽지함 · 블라인드 쪽지">✉️${n ? ` ${n}` : ''}${noteUnread(d) ? '<i class="ft-dot"></i>' : ''}</button></div>`;
}
// 🏆 this week's ranking, a tab of the board: it opens once my profile is judged; tap a man to see him
function bRank(d) {
    if (!d.judge) return `<div class="ft-empty"><h3>🏆 인기 랭킹</h3><p>프로필 심사를 받으면 이번 주 랭킹이 열려요</p><button class="ft-cta" data-act="go-judge">🧐 프로필 심사 받기</button></div>`;
    const l = ranking(d), live = (x) => Object.values(d.people).find((p) => (x.bot && p.botFile === x.bot) || (x.id && p.id === x.id)) ?? [...d.deck, ...(d.passed ?? [])].find((c) => (x.bot && c.botFile === x.bot) || (x.id && c.id === x.id));
    const face0 = (x) => { const c = live(x); if (c) return pic(c, true); const b = x.bot && pack.bots.find((y) => y.file === x.bot); return pic({ img: b ? botImg(b) : '', name: x.en }, true); };
    return `<div class="ft-rkbox"><p class="ft-rkme" data-tip="랭킹 남자는 내 등급이 낮을수록 잘 안 이어져요">나 ${gem(gradeOf(d.judge.score)[1])} ${gradeOf(d.judge.score)[2]} · ★ ${d.judge.score} · ${rankOf(d.judge.score)}</p>${l.length ? l.map((x) => `<button class="ft-rkrow" data-act="rank-open" data-k="${x.n}"><b class="ft-rkn">${x.n}</b><span class="ft-av">${face0(x)}</span><span>${esc(live(x) ? nm(live(x)) : koMen(x.name))}${x.age ? ` <small>${esc(x.age)}</small>` : ''}</span>${x.fresh ? '<em class="ft-rkmv new">NEW</em>' : x.mv ? `<em class="ft-rkmv ${x.mv > 0 ? 'up' : 'dn'}">${x.mv > 0 ? '▲' : '▼'}${Math.abs(x.mv)}</em>` : ''}<i>›</i></button>`).join('') : '<p class="ft-sys">아직 랭킹이 없어요</p>'}<p class="ft-sys">플링 시간으로 몇 시간마다 순위가 바뀌어요 · 가끔 만나기에 섞여 나와요</p></div>`;
}
// 🎛 the board's own settings, right on the board: its mood, the popular cut, 자두 comments
function bSet(d) {
    const s = cfg();
    return `<div class="ft-bset"><p class="ft-label" data-tip="고른 분위기가 게시판의 주류가 돼요. 전부 그렇진 않고, 새 글 · 댓글 · 답글의 3분의 2쯤이 그쪽으로 기울어요. 여러 개 같이 켤 수 있고, 「지향 · 포지션 표시」를 켜면 지향 분위기도 생겨요">🎪 커뮤 분위기</p>${groupChips('bfun', bfunGroups(), (k) => (s.bfun ?? []).includes(k))}
<label class="ft-field"><span data-tip="점수 = 추천 + 댓글 × 3 + 답글 × 2 (하루 지나면 절반). 이 점수를 넘어야 🔥 인기에 뜨고, 그중 위 3개가 베스트예요">🔥 인기 컷 <b data-hotv>${hotCut()}점</b></span><input class="ft-range" type="range" min="5" max="200" step="5" value="${hotCut()}" data-cfg="hotCut"></label>
<button class="ft-line" data-act="jadu-cmt"><span data-tip="글 종류에 맞는 사람들이 주로 댓글을 달아요. 자두 글엔 자두들이, 후기엔 자기 후기 있는 사람들이, 19금엔 화끈한 사람들이">🧲 끼리끼리 댓글</span><i class="ft-sw${s.jaduCmt ? ' on' : ''}"></i></button>
<button class="ft-line" data-act="cmt-open"><span data-tip="켜면 「새 글 보기」는 글과 대표 댓글만 받아 빨리 뜨고, 나머지 댓글은 글을 처음 열 때 받아요 (열 때마다 AI 호출). 끄면 새 글을 받을 때 댓글까지 한 번에 오고, 따로 부르는 건 오래 기다린 내 글에 댓글이 이어지는 하루 한 번뿐이에요">💬 글 열 때 댓글 받기</span><i class="ft-sw${s.cmtOpen ? ' on' : ''}"></i></button></div>`;
}
function boardView(d) {
    if (ui.bc) return bCompose(d);
    const open = ui.post && d.board.find((x) => x.id === ui.post);
    if (open) return bDetail(open, d);
    ui.post = '';
    const tab = ui.btab ?? 'new';
    const tabs = bTabs(d, tab);
    const hid = d.gemHide, me = { me: true };
    if (!handleSet(d)) ui.idEdit = true;
    const idRow = `<div class="ft-bidrow"><button class="ft-bid" data-act="b-idset" data-tip="내 게시판 아이디 · 눌러서 바꾸거나 티어를 숨겨요">${boardGem(me, d)}<b class="ft-h" style="--h:${hue(myHandle(d))}">${esc(myHandle(d))}</b><small>★ ${karma(d)}</small></button><button class="ft-bsetb tip-r${ui.bset ? ' on' : ''}" data-act="bset" data-tip="커뮤 분위기 · 인기 컷 · 댓글">🎛</button>${ui.bset ? bSet(d) : ''}${ui.idEdit ? `<div class="ft-bidset"><label class="ft-field"><span data-tip="익명 글 · 댓글에 이 아이디가 붙어요">🪪 게시판 아이디</span><input data-handle value="${esc(ui.newH ?? myHandle(d))}" maxlength="20" autocomplete="off"></label><button class="ft-chip on" data-act="h-set" data-tip="${handleSet(d) ? '바꾸면 다들 새 사람으로 알아요. 예전 글은 예전 아이디로 남고, ★ 점수도 처음부터예요' : '처음 한 번은 무료예요. 나중에 바꾸려면 루비가 들어요'}">${handleSet(d) ? `바꾸기 · ${ruby(COST.handle)}` : '이 아이디로 시작'}</button><button class="ft-chip tip-r${hid ? '' : ' on'}" data-act="b-gemhide" data-tip="${hid ? '숨기면 다들 궁금해하고 「까 봐」 해요' : d.judge ? '티어 보석이 아이디 옆에 보여요' : '심사 전이라 회색 보석(탈락)이 붙어요'}">${hid ? '🔒 티어 숨김' : '💎 티어 보임'}</button></div>` : ''}</div>`;
    if (tab === 'noti') { for (const n of d.bnoti ?? []) n.read = true; return { body: `${tabs}${idRow}${bNoti(d)}` }; }
    if (tab === 'rank') return { body: `${tabs}${idRow}${bRank(d)}`, foot: '<button class="ft-fab" data-act="bc-open" aria-label="글쓰기" title="글쓰기">✏️</button>' };
    const pin = d.board.filter((p) => p.notice), rest = d.board.filter((p) => !p.notice);
    const list = tab === 'hot' ? [...pin, ...rest.filter((p) => heat(p, d) >= hotCut()).sort((a, b) => heat(b, d) - heat(a, d))] : tab === 'saved' ? rest.filter((p) => p.saved) : [...pin, ...rest.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))];
    // ⚡ an empty board opens on the first page 플링 세팅 made: no call
    if (!d.board.length && !(d.boardLog ?? []).length && seedFor() && !busy('board') && ui.seeded !== here()) { ui.seeded = here(); setTimeout(boardMore, 0); }
    const lim = ui.bLim ?? 15, shown = list.slice(0, lim);
    const pill = tab === 'saved' ? '' : `<button class="ft-bnew" data-act="board-more" data-tip="새 글을 한 번에 불러와요 · 🔖 저장 · 내 글 · 베스트 · 공지는 남아요">${busy('board') ? '새 글 불러오는 중…' : '↑ 새 글 보기'}</button>`;
    const empty = tab === 'saved' ? '<div class="ft-empty"><p>🔖 저장한 글이 없어요</p></div>' : `<div class="ft-empty"><h3>게시판</h3><p>${busy('board') ? '글을 불러오는 중이에요' : '「새 글 보기」를 눌러 보세요'}</p></div>`;
    const status = busy('post') ? '<p class="ft-sys">내 글에 반응을 기다리는 중이에요</p>' : busy('see') ? '<p class="ft-sys">사진을 보는 중이에요</p>' : '';
    return { body: `${tabs}${idRow}${evBar(d)}${pill}${status}${shown.length ? `<div class="ft-blist">${shown.map((p) => bRow(p, d)).join('')}</div>` : empty}${list.length > lim ? `<button class="ft-bmore" data-act="b-lim">더 보기 · ${list.length - lim}</button>` : ''}`, foot: '<button class="ft-fab" data-act="bc-open" aria-label="글쓰기" title="글쓰기">✏️</button>' };
}
function likesView(d) {
    const all = likers(d), hidden = all.filter((c) => !c.shown && !c.peek);
    const one = (c) => { const open = c.shown || c.peek; return `<div class="ft-liker${open ? '' : ' blur'}"><span>${pic(c, true)}</span>${open ? `<b>${esc(nm(c))}${c.age ? `, ${esc(c.age)}` : ''}</b>${gemTag(c) ? `<div class="ft-rank">${gemTag(c)}</div>` : ''}<button class="ft-cta" data-act="like-back" data-k="${c.id}">♥ 이어지기</button>` : '<b>？</b>'}</div>`; };
    return `<div class="ft-sub"><button class="ft-back" data-act="view" data-k="meet" aria-label="뒤로">‹</button><b>💗 나를 좋아한 사람</b><small>${all.length}명</small></div>
${hidden.length ? `<button class="ft-cta" data-act="likes-open">${hidden.length}명 모두 보기 · ${ruby(COST.likes)}</button>` : ''}<div class="ft-likers">${all.map(one).join('') || '<p class="ft-sys">아직 없어요</p>'}</div>`;
}
function rubyView(d) {
    const open = Object.values(d.people).filter((p) => p.mission && p.status !== 'gone');
    return `<div class="ft-wallet"><b>${ruby(d.rubies)}</b>${d.tickets ? `<small>🔓 열람권 ${d.tickets}</small>` : ''}</div>
<p class="ft-label">🎯 받은 미션 — 해냈으면 누르고, 다음 메시지 때 확인받아요</p>${open.map((p) => `<div class="ft-line static"><b><small>${esc(nm(p))}</small><br>${esc(sh(p.mission))}</b><button class="ft-chip${p.mission.claimed ? '' : ' on'}" data-act="m-claim" data-k="${p.id}">${p.mission.claimed ? '완수 취소' : `완수 ${ruby(p.mission.r)}`}</button></div>`).join('') || '<p class="ft-sys">대화방의 ＋에서 「미션 받기」를 누르면 상대가 미션을 걸어 줘요</p>'}
<p class="ft-label">🚀 부스트</p><button class="ft-line" data-act="boost"><b>${d.boost ? '켜졌어요. 다음에 사람을 찾을 때 적용돼요' : '다음에 찾을 때 나를 먼저 좋아한 사람들이 연락해요'}</b>${d.boost ? '' : `<span class="ft-cost">${ruby(COST.boost)}</span>`}</button>
<p class="ft-label">🎰 뽑기</p><button class="ft-cta" data-act="draw">한 번 뽑기 · ${ruby(COST.draw)}</button>${ui.drawn ? `<p class="ft-drawn">${esc(ui.drawn)}</p>` : ''}`;
}
function qaView(d) {
    const l = d.me.qa ?? [];
    const one = (x, i) => `<label class="ft-field col ft-qaf"><span>💬 ${esc(QA.find((q) => q[0] === x.q)?.[1] ?? x.q)}<button class="ft-mini" data-act="qa-del" data-k="${i}" aria-label="빼기">✕</button></span><input data-qa="${i}" value="${esc(x.a ?? '')}" placeholder="답을 적어 주세요" autocomplete="off"></label>`;
    const pick = ui.qaPick ? `<div class="ft-qapick">${groupChips('qa-add', QA_GROUPS.map(([g, qs]) => [g, qs.filter((q) => !l.some((x) => x.q === q[0]))]), () => false)}</div>` : '';
    return `${l.map(one).join('')}${l.length < 3 ? `<button class="ft-chip${ui.qaPick ? ' on' : ''}" data-act="qa-pick">💬 프로필 질문 ${l.length ? '하나 더' : '골라 답하기'} (${l.length}/3)</button>` : ''}${pick}`;
}
// 📷 my photos: the first is the main one, the rest an album; each can be a real photo (with or without words), a drawn one, or words alone
const MY_PICS = 7;
function myPicsView(d) {
    const ps = d.me.pics ?? [];
    const tile = (x, i) => `<div class="ft-mypic${i ? '' : ' main'}">${x.img ? `<img src="${esc(x.img)}" alt="">` : x.art ? `<button class="ft-mpph draw" data-act="mp-draw" data-k="${i}">${apBusy.has(x.aid) ? '⏳ 그리는 중…' : '🎨 눌러서 그리기'}</button>` : `<span class="ft-mpph">📝<small>글로 된 사진</small></span>`}${i ? `<button class="ft-mini ft-mpstar" data-act="mp-main" data-k="${i}" aria-label="대표 사진으로" title="대표 사진으로">★</button>` : '<em class="ft-mpmain">대표</em>'}<button class="ft-mini" data-act="mypic-del" data-k="${i}" aria-label="빼기">✕</button><input data-mypic="${i}" value="${esc(x.look)}" placeholder="${x.img ? (seeOn() ? '한마디 (안 적어도 돼요)' : '어떤 사진인지') : '어떤 사진인지'}"></div>`;
    const add = ps.length < MY_PICS ? `<button class="ft-mypic empty${ui.mpAdd ? ' on' : ''}" data-act="mp-add" aria-label="사진 넣기" title="사진 넣기 · 첫 장이 대표 사진이에요"><span>${busy('mypic') ? '…' : '＋'}</span></button>` : '';
    const row = ui.mpAdd && ps.length < MY_PICS ? `<div class="ft-quote ph"><label class="ft-pic"><span>🖼 사진 올리기</span><input type="file" accept="image/*" data-mypic-add hidden></label>${apHas() ? `<button class="ft-pic${ui.mpDraw ? ' on' : ''}" data-act="mp-drawsw">🎨 그려서 넣기</button>` : ''}<input data-mpnew value="${esc(ui.mpLook ?? '')}" placeholder="${ui.mpDraw ? '어떤 사진을 그릴지' : '어떤 사진인지 · 글로만 넣어도, 사진만 올려도 돼요'}" autocomplete="off"><button class="ft-chip on" data-act="mp-text">넣기</button><button data-act="mp-x" aria-label="닫기">✕</button></div>` : '';
    const txt = ps.some((x) => x.img) ? `<label class="ft-field ft-mptxt"><span data-tip="켜면 올린 사진은 화면에만 보이고, 상대 · 심사 회원에게는 사진에 적은 글만 전해져요">📝 사진은 적은 글로만 전하기</span><select data-metxt><option value="0"${d.me.txtOnly ? '' : ' selected'}>끔</option><option value="1"${d.me.txtOnly ? ' selected' : ''}>켬</option></select></label>` : '';
    return `<div class="ft-mypics">${ps.map(tile).join('')}${add}</div>${row}${txt}`;
}
// 💔 the section: who waits in the story, how Fling may reach them, where things stand
function relView(d, top) {
    const r = relOf(d), s = cfg(), mode = r.mode, sus = Math.round(r.sus ?? 0), st = stageOf(sus), sneak = r.has && (mode === 'secret' || mode === 'caught');
    const pick = (act, list, on) => `<span class="ft-tags">${list.map(([k, l]) => `<button class="ft-chip${on(k) ? ' on' : ''}" data-act="${act}" data-k="${k}">${l}</button>`).join('')}</span>`;
    const men = Object.values(d.people).filter((p) => p.status !== 'gone' && p.msgs.some((m) => !m.sys));
    // who: one card
    const who = `<div class="ft-relcard"><div class="ft-relrow"><b data-tip="본편 이야기에 연인 · 배우자가 있으면 「있음」. 플링 일이 그 사람에게 닿을지를 아래에서 정해요">본편에 내 상대</b>${pick('rel-has', [['no', '없음'], ['yes', '있음']], (k) => (k === 'yes') === !!r.has)}</div>${r.has ? `<div class="ft-relrow"><input data-rel="who" value="${esc(r.who ?? '')}" placeholder="${esc(ctx().name2 ?? '이름')}" autocomplete="off" aria-label="누구">${pick('rel-kind', REL_KIND.map(([k, l]) => [k, l]), (k) => r.kind === k)}</div>` : ''}</div>`;
    // where things stand: a track of the five stages, the gauge, and why
    const track = REL_STAGE.map(([n, l]) => `<span class="${(r.open ? 100 : sus) >= n ? 'on' : ''}${st[0] === n && !r.open ? ' now' : ''}">${l}</span>`).join('');
    const status = sneak ? `<div class="ft-relcard ft-relst${sus >= 75 || r.open ? ' hot' : ''}"><div class="ft-relh"><b>${r.res === 'end' ? '💔 헤어짐' : r.open ? '💥 들켰어요' : `${esc(relWho(d))}의 의심`}</b>${r.res === 'end' ? '' : '<small class="ft-relsend" data-tip="의심 단계 · 눈치챈 것 · 남은 흔적 · 데이트 핑계가 본편 답마다 같이 전달돼요">📨 본편에 전달 중</small>'}<em>${r.res === 'end' ? '' : sus}</em></div>${r.res === 'end' ? '' : `<div class="ft-sus"><i style="width:${r.open ? 100 : sus}%"></i></div><div class="ft-track">${track}</div>`}
${(r.why ?? []).length && !r.open && r.res !== 'end' ? `<div class="ft-relbits"><b>👁 눈치챈 것</b>${(r.why ?? []).map((x) => `<span>${esc(x.ko)}</span>`).join('')}</div>` : ''}${(r.traces ?? []).length ? `<div class="ft-relbits tr"><b data-tip="${esc(relWho(d))}이(가) 가까이 오면 알아챌 수 있게 본편에 그대로 전달돼요. 본편 8턴이 지나면 사라져요">👀 남은 흔적</b>${r.traces.map((t) => { const left = Math.max(1, 8 - (turnNo() - (t.at ?? 0))), man = nm(d.people[t.who]) || '?'; return `<span data-tip="${esc(man)}님과 만난 뒤 남았어요 · 본편에 ${left}턴 더 남아 있어요">${TRACE_IC[t.k] ?? '👀'} ${TRACES.find((x) => x[0] === t.k)?.[1] ?? ''}<small>${esc(man)} · ${left}턴</small></span>`; }).join('')}</div>` : ''}${r.pend ? '<small class="ft-relw warn">⚠️ 다음 본편 답에서 들켜요</small>' : ''}${r.caught?.[0] && !r.open ? `<small class="ft-relw">💥 ${esc(r.caught[0].name)} 일로 들킴 · ${REL_RES.find((x) => x[0] === r.res)?.[1] ?? ''}</small>` : ''}${r.open ? `<small class="ft-relw">💥 ${esc(r.caught?.[0]?.name ?? '')} 일로 들켰어요. 본편에서 어떻게 됐는지 골라 두면 그대로 기억돼요</small>${pick('rel-res', REL_RES, () => false)}` : ''}</div>` : '';
    // how Fling and the story mix: four tiles, the chosen one explained under them
    const modes = r.has ? `<p class="ft-label">플링과 본편</p><div class="ft-relms">${REL_MODE.map(([k, l]) => `<button class="ft-relm${mode === k ? ' on' : ''}" data-act="rel-mode" data-k="${k}"><span>${l.split(' ')[0]}</span><b>${l.split(' ').slice(1).join(' ')}</b></button>`).join('')}</div><p class="ft-reldesc">${REL_MODE.find((x) => x[0] === mode)?.[2] ?? ''}</p>` : '';
    // the men on Fling: does he know, and the excuse for a date that is coming
    const people = r.has && mode !== 'apart' && mode !== 'open' && men.length ? `<p class="ft-label" data-tip="모르면 그는 나를 싱글로 알아요. 데이트하다 들통나면 그때 알게 되고 바로 반응해요">플링 사람들</p><div class="ft-relcard ft-relmen">${men.map((p) => { const plan = sneak && p.status === 'story' && !metUp(p); return `<div class="ft-relman"><div class="ft-relrow"><span class="ft-av sm">${pic(p, true)}</span><b>${esc(nm(p))}</b><small>${p.status === 'story' ? (metUp(p) ? '만난 사이' : '만남 약속') : '대화 중'}</small><button class="ft-chip${knowsOf(p, d) ? ' on' : ''}" data-act="rel-knows" data-k="${p.id}">${knowsOf(p, d) ? '내 상대를 앎' : '싱글로 앎'}</button></div>${plan ? `<input data-alibi="${p.id}" value="${esc(p.alibi ?? '')}" placeholder="🕵️ ${esc(relWho(d))}에게 댈 핑계 (야근, 친구 생일…)" autocomplete="off">` : ''}</div>`; }).join('')}</div>` : '';
    const fine = `<details class="ft-relfine"${ui.relFine ? ' open' : ''}><summary data-act="rel-fine">세부 설정</summary><div class="ft-relcard">
${sneak ? `<div class="ft-relrow"><b>의심 속도</b>${pick('rel-speed', [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']], (k) => r.speed === k)}</div><div class="ft-relrow"><b>흔적</b>${pick('rel-trace', [['none', '안 남음'], ['some', '가끔'], ['often', '자주']], (k) => r.trace === k)}</div>` : ''}
${r.has && mode !== 'apart' && mode !== 'open' ? `<div class="ft-relrow"><b data-tip="새로 만나는 사람이 처음부터 내 상대를 알지">새 사람이 아는지</b>${pick('rel-kdef', [['no', '모름'], ['half', '반반'], ['yes', '앎']], (k) => r.kdef === k)}</div>` : ''}
${!r.has || mode !== 'apart' ? `<div class="ft-relrow"><b data-tip="${r.has && ['secret', 'caught'].includes(mode) ? '호감 쌓인 사람이 있으면 가끔 본편 상대가 폰에 뜬 플링 알림을 봐요. 보면 의심이 올라요' : '호감 쌓인 사람이 있으면 가끔 본편의 옆 사람(가족 · 질투할 사람)이 알림을 봐요'}">폰 검사 연출</b>${pick('rel-peek', [['off', '끔'], ['some', '가끔'], ['often', '자주']], (k) => (s.peek ?? 'some') === k)}</div>` : ''}
${mode === 'apart' && r.has ? `<div class="ft-relrow"><b data-tip="데이트 후기를 쓰면, 본편에서 그가 처음 나온 곳부터 지금까지를 실리태번 숨기기(👻)로 본편 AI가 못 보게 해요. 그는 데이트를 그대로 기억해요">🙈 데이트 장면 숨기기</b>${pick('hide-date', [['0', '끔'], ['1', '켬']], (k) => (k === '1') === (s.hideDate !== false))}</div>` : ''}
<div class="ft-relrow"><b data-tip="켜면 플링 남자와 만나는 장면에 본편 캐릭터가 끼어들지 않아요. 데이트 후기를 쓰면 풀려요">👥 둘만 만나기</b>${mode === 'apart' && r.has ? '<small>완전 별개라 항상 켜짐</small>' : mode === 'caught' && r.has ? '<small>들키고 싶음이라 항상 꺼짐 · 본편 캐릭터가 마주칠 수 있어요</small>' : pick('rel-alone', [['0', '끔'], ['1', '켬']], (k) => (k === '1') === !!s.alone)}</div>
${mode === 'caught' && r.has ? '' : `<div class="ft-relrow"><b data-tip="만나는 장면에서 본편 캐릭터를 얼마나 세게 빼낼지">강도</b>${pick('rel-alv', Object.entries(ALONE_LV), (k) => (s.aloneLv ?? 'firm') === k)}</div>
<div class="ft-relrow"><b data-tip="본편 대화 몇 개 위에 들어갈지. 0이면 답 바로 앞이라 가장 세게 먹혀요">깊이</b><input data-cfg="aloneDepth" type="number" min="0" max="10" value="${clamp(Math.round(Number(s.aloneDepth ?? 1)), 0, 10)}"></div>`}</div></details>`;
    return { body: `${top('💔 본편과의 관계', '', '본편 이야기에 내 상대가 있으면, 플링 일이 그 사람에게 어떻게 닿을지 정해요')}${who}${status}${modes}${people}${r.has ? '' : '<p class="ft-sys">본편에 연인 · 배우자가 있으면 「있음」을 골라 주세요. 의심 · 흔적 · 들킴이 생겨요</p>'}${fine}` };
}
function meView(d) {
    const s = cfg(), c = ctx(), top = (t, sub = '', tip = '') => `<div class="ft-sub"><button class="ft-back" data-act="edit" data-k="${['mood', 'rel', 'bible', 'lib', 'cards', 'ban'].includes(ui.edit) ? 'set' : ''}" aria-label="뒤로" title="뒤로">‹</button><b${tip ? ` data-tip="${esc(tip)}"` : ''}>${t}</b><small>${sub}</small></div>`;
    if (ui.edit === 'rel') return relView(d, top);
    if (ui.edit === 'tags') return { body: `${top('내 특성', `${d.me.tags.length}/8`)}${groupChips('mytag', [...TRAIT_GROUPS, ...LOOK_GROUPS], (k) => d.me.tags.includes(k))}<p class="ft-label">재산</p>${chips('wealth', WEALTH, (k) => d.me.wealth === k)}` };
    if (ui.edit === 'on' || ui.edit === 'off' || ui.edit === 'want') return { body: `${top('💘 이끌림', `♥ ${d.want.on.length} · ✕ ${d.want.off.length}`, '한 번 누르면 ♥ 좋아요, 두 번 누르면 ✕ 싫어요, 한 번 더 누르면 지워져요. 싫어요만 골라도 돼요. 많이 고르면 매번 그중 몇 개씩 섞어서 써요')}${ATTR_GROUPS.map(([l, pool]) => `<p class="ft-label ft-glabel">${l}</p><div class="ft-chips">${pool.map(([k, t]) => { const st = d.want.on.includes(k) ? 'on' : d.want.off.includes(k) ? 'no' : ''; return `<button class="ft-chip${st ? ` ${st}` : ''}" data-act="want" data-k="${k}">${st === 'on' ? '♥ ' : st === 'no' ? '✕ ' : ''}${esc(t)}</button>`; }).join('')}</div>`).join('')}` };
    if (ui.edit === 'secret') return { body: `${top('🤫 몰래 원하는 것', `${(d.me.secret ?? []).length}/6`, '아무에게도 안 보여요. 서로 맞물릴 때만 「서로 통해요」로 둘 다에게 보여요 (리드하기 ↔ 리드당하기처럼)')}${chips('secret', DESIRES, (k) => (d.me.secret ?? []).includes(k))}` };
    if (ui.edit === 'judge') { const j = d.judge; return { body: `${top('🧐 프로필 심사', j && !ui.live ? rankJ(j) : '', '회원 천여 명이 실시간으로 점수를 매겨요. 3.5점부터 통과, 등급이 오를 때마다 루비를 받아요 (다이아는 100개)')}${j ? judgeBox(d) : judgeBtn(d)}` }; }
    if (ui.edit === 'quiz') {
        const i = ui.qi ?? 0, q = QUIZ[i];
        return { body: `${top('🎲 성향 검사', `${i + 1} / ${QUIZ.length}`, '답하면 프로필이 자동으로 채워져요. 상대에게는 「자동 작성」으로 보여요')}<div class="ft-quiz"><span><i style="width:${((i + 1) / QUIZ.length) * 100}%"></i></span><em class="ft-qstep">Q${i + 1}</em><h3>${esc(q[0])}</h3><div class="ft-qgrid">${q[1].map(([l], k) => `<button class="ft-qopt t${(k % 4) + 1}" data-act="quiz" data-k="${k}"><i>${['🌸', '🫧', '🍀', '🍑'][k % 4]}</i>${esc(l)}</button>`).join('')}</div>${i ? '<button class="ft-quiet" data-act="quiz-back">‹ 이전 질문</button>' : ''}</div>` };
    }
    if (ui.edit === 'hide') { const h = d.me.hide ?? {}; return { body: `${top('🙈 비공개', '', '숨긴 건 루비로도 안 열려요. 대신 완성도가 내려가요')}${HIDE.map(([k, l]) => `<button class="ft-line" data-act="hide" data-k="${k}"><span>${l}</span><b>${h[k] ? '🙈 비공개' : '공개'}</b><i class="ft-sw${h[k] ? ' on' : ''}"></i></button>`).join('')}` }; }
    if (ui.edit === 'info') { const i = d.me.info ?? {}; return { body: `${top('📋 자세한 정보', '안 적어도 돼요')}
<label class="ft-field"><span>키 <b data-hv>${d.me.height ? `${d.me.height}cm` : '안 적음'}</b></span><input class="ft-range" type="range" min="144" max="190" value="${d.me.height || 144}" data-height></label>
<label class="ft-field col"><span>하는 일</span><input data-me="job" value="${esc(d.me.job ?? '')}" placeholder="예: 카페 사장, 대학생, 간호사"></label>
${INFO_GROUPS.map(([g, ks]) => `<p class="ft-label ft-ghead">${g}</p>${ks.map((k) => INFO.find((x) => x[0] === k)).filter(Boolean).map(([k, l, o]) => `<p class="ft-label">${l}</p>${chips(`info-${k}`, o, (x) => i[k] === x)}`).join('')}`).join('')}` }; }
    if (ui.edit === 'cats') return { body: `${top('➕ 추가 항목', '', '이 챗(세계관)에만 있어요. 만들기를 누르면 AI가 한 번 불려서 지금 있는 사람들 모두의 신상에 채워 넣고, 새로 오는 사람들도 이 항목을 달고 와요')}
${cats(d).map((k) => `<div class="ft-line static"><span>${esc(nm(k))}</span><input data-cat="${k.id}" value="${esc(k.mine)}" placeholder="내 값"><button class="ft-mini" data-act="cat-del" data-k="${k.id}" aria-label="빼기">✕</button></div>`).join('')}
<label class="ft-field col"><span>새 항목</span><input data-catnew="name" placeholder="예: 발 사이즈, 마력 속성, 전생" autocomplete="off"></label>
<label class="ft-field col"><span>내 값 (안 적어도 돼요)</span><input data-catnew="mine" placeholder="예: 240" autocomplete="off"></label>
<button class="ft-cta" data-act="cat-add">${busy('cat') ? '만드는 중…' : '만들기'}</button>` };
    if (ui.edit === 'saved') { const list = cfg().meSaved ?? []; return { body: `${top('💾 저장한 프로필', '', '모든 챗에서 같이 써요. 불러오면 이 챗의 내 프로필과 이끌림이 바뀌어요')}
<button class="ft-cta" data-act="me-save">지금 프로필 저장하기</button>
${list.map((x, i) => `<div class="ft-line static"><span class="ft-av">${x.me?.pics?.[0]?.img ? `<img src="${esc(x.me.pics[0].img)}" alt="">` : '🙂'}</span><b>${esc(x.label)}</b><button class="ft-chip" data-act="me-load" data-k="${i}">불러오기</button><button class="ft-mini" data-act="me-del" data-k="${i}" aria-label="지우기">✕</button></div>`).join('') || '<p class="ft-sys">아직 저장한 프로필이 없어요</p>'}` }; }
    if (ui.edit === 'cards') { const list = cfg().cardSaved ?? []; return { body: `${top('💾 저장한 카드', '', '모든 챗에서 같이 써요. 불러오면 만나기 맨 앞에 떠요')}
${list.map((x, i) => `<div class="ft-line static"><span class="ft-av">${pic(x, true)}</span><b>${esc(nm(x))}${x.age ? `, ${esc(x.age)}` : ''}</b><button class="ft-chip" data-act="card-load" data-k="${i}">불러오기</button><button class="ft-mini" data-act="card-del" data-k="${i}" aria-label="지우기">✕</button></div>`).join('') || '<p class="ft-sys">아직 저장한 카드가 없어요. 만나기의 💾 나 대화방 ⋯ 메뉴에서 저장해요</p>'}` }; }
    if (ui.edit === 'mybook') { if (!ui.lore) setTimeout(loreBooks, 0); return { body: `${top('📚 로어북으로 내 프로필', '', '로어북에서 나에 대한 내용을 읽고 소개 · 특성 · 취미 · 신상을 한 번에 채워요 (AI 호출 1번). 비밀이나 남에게 안 할 얘기는 빼고, 페르소나 설명도 같이 봐요')}<label class="ft-field col"><span>로어북</span><select data-mybook><option value="">${ui.lore?.books ? '고르기' : '불러오는 중…'}</option>${(ui.lore?.books ?? []).map((x) => `<option value="${esc(x)}"${ui.myBook === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label><button class="ft-cta" data-act="me-book">${busy('mebook') ? '만드는 중…' : '프로필 만들기'}</button>` }; }
    if (ui.edit === 'hobby') return { body: `${top('🎨 취미 · 관심사', `${(d.me.hobbies ?? []).length}/8`, '세 개 이상 고르면 완성도가 올라가요. 상대가 보고 얘기를 꺼내요')}${groupChips('hobby', HOBBY_GROUPS, (k) => (d.me.hobbies ?? []).includes(k))}` };
    if (ui.edit === 'rated') return { body: `${top('⭐ 받은 후기', `${ratedAvg(d)}점`, '직접 만난 사람이 남긴 후기예요. 평균이 좋으면 좋아요를 더 받아요')}${ratedMe(d).map((r) => `<div class="ft-post"><small>${esc(r.who)} · ${'★'.repeat(r.n)}${'☆'.repeat(5 - r.n)}</small><p>${esc(sh(r))}</p></div>`).join('')}` };
    if (ui.edit === 'lib' || ui.edit === 'mine') {
        const l = lib(), k = ui.addKind ?? 'file', n = l.bots.length + l.pics.length + d.mine.length;
        const form = k === 'file' ? `<label class="ft-pic"><span>${busy('lib') ? '올리는 중…' : '＋ 그림 · 봇카드 파일 고르기 (여러 개)'}</span><input type="file" accept="image/*" multiple data-lib-add hidden></label>`
            : k === 'link' ? `<label class="ft-field col"><span>내 캐릭터 카드에서</span><select data-pick="char"><option value="">고르기</option>${(c.characters ?? []).map((x, i) => `<option value="${i}">${esc(nm(x))}</option>`).join('')}</select></label>`
            : `<form class="ft-form" data-act="mine-add"><input name="name" placeholder="이름" autocomplete="off"><textarea name="desc" rows="4" placeholder="어떤 사람인지 아무렇게나 (외모 · 성격 · 하는 일 · 말투)"></textarea><label class="ft-pic"><span>📷 사진 넣기 (선택)</span><input name="pic" type="file" accept="image/*" hidden></label><button class="ft-cta">${busy('mine') ? '올리는 중…' : '넣기'}</button></form>`;
        return { body: `${top('🧸 캐릭터 넣기', `${n}개`, '넣으면 AI가 바로 한 번 프로필을 만들어 만나기 맨 앞 카드로 띄워요. 여러 개를 한꺼번에 넣었으면 「지금 만들기」를 누르세요. 그림은 사람을 찾을 때 어울리는 사람에게 붙어요. 그림 · 봇카드는 모든 챗, 설명 · 카드 연결 · 로어북은 이 챗에서 써요')}
${chips('add-kind', [['file', '그림 · 봇카드'], ['desc', '설명 쓰기'], ['link', '카드 연결']], (x) => x === k)}
${k === 'desc' || k === 'link' ? (ui.lore ? '' : (setTimeout(loreBooks, 0), '')) + refPick(c) : ''}${form}
${l.bots.map((x) => `<div class="ft-line static"><img class="ft-thumb" src="${esc(x.img)}" alt=""><b>${esc(nm(x))}<small> ${(d.libUsed ?? []).includes(x.img) ? '카드로 나왔어요' : '기다리는 중'}</small></b>${(d.libUsed ?? []).includes(x.img) ? '' : `<button class="ft-chip on" data-act="own-now" data-k="l:${x.id}">${busy('find') ? '만드는 중…' : '지금 만들기'}</button>`}<button class="ft-mini" data-act="lib-del" data-k="${x.id}" aria-label="빼기">✕</button></div>`).join('')}
${l.pics.map((x) => `<div class="ft-line static"><img class="ft-thumb" src="${esc(x.img)}" alt=""><input data-lib="${x.id}" value="${esc(x.look)}" placeholder="어떤 그림인지 (머리색 · 분위기)"><button class="ft-mini" data-act="lib-del" data-k="${x.id}" aria-label="빼기">✕</button></div>`).join('')}
${d.mine.map((m, i) => `<div class="ft-line static">${m.avatar ? `<img class="ft-thumb" src="${esc(m.avatar)}" alt="">` : `<span class="ft-thumb ft-noimg">${face()}</span>`}<b>${esc(nm(m))}<small> ${m.used ? '카드로 나왔어요' : '기다리는 중'}</small></b>${m.used ? '' : `<button class="ft-chip on" data-act="own-now" data-k="m:${i}">${busy('find') ? '만드는 중…' : '지금 만들기'}</button>`}<button class="ft-mini" data-act="mine-del" data-k="${i}" aria-label="빼기">✕</button></div>`).join('')}` };
    }
    if (ui.edit === 'mood') return { body: `${top('분위기')}<p class="ft-label" data-tip="불장난은 빨리 친해지고 여러 명과 가볍게, 진지는 천천히 까다롭게 한 사람에게. 이어질 확률 · 호감 오르는 속도 · 약속 시점 · 질투 · 까다로움이 같이 바뀌어요">🎮 놀이 방식</p>${chips('play', Object.entries(PLAY).map(([k, v]) => [k, v[0]]), (k) => (s.play ?? 'normal') === k)}<p class="ft-label" data-tip="켜면 선을 넘거나 계속 매달릴 때 상대가 차단할 수 있어요. 끄면 경고까지만 해요">🚫 선 넘으면 상대가 차단</p>${chips('block', [['on', '켬'], ['off', '끔']], (k) => (s.block !== false) === (k === 'on'))}<p class="ft-label" data-tip="번듯한 프로필 뒤에 진짜 결점(잠수, 러브바밍, 거짓말, 몰래 애인 있음, 집착 등)을 숨긴 남자가 얼마나 섞일지. 대화하다 보면 드러나요">🃏 결점 숨긴 남자</p>${chips('flaw', Object.entries(FLAW).map(([k, v]) => [k, v[0]]), (k) => (s.flaw ?? 'some') === k)}<p class="ft-label" data-tip="랜덤챗 서핑에서 만나는 사람들. 막장은 거의 다 쓰레기거나 갑자기 돌변해요">🌊 서핑 상대</p>${chips('surfy', Object.entries(SURFY).map(([k, v]) => [k, v[0]]), (k) => (s.surfy ?? 'normal') === k)}<p class="ft-label" data-tip="서핑에 가끔 이상한 손님이 걸려요. 👻 유령계(봇) · 💍 유부남 · 🎭 바람둥이 · 💸 루비 조르는 제비 · 📣 인플루언서 · 👀 따라다니는 스토커 · 😳 본편에서 아는 사람. 누군지는 나갈 때 알려 줘요">🎪 이상한 손님</p>${chips('guests', [['off', '끔'], ['some', '가끔'], ['often', '자주']], (k) => (s.guests ?? 'some') === k)}${d?.stalker && !d.stalker.off ? `<button class="ft-chip" data-act="stalker-off" data-tip="이 챗에서 스토커가 더는 안 나타나요">👀 ${esc(d.stalker.h)} 떼어내기</button>` : ''}<p class="ft-label" data-tip="0은 전혀 없음, 5는 대놓고 플러팅, 10은 다들 대놓고 밝힘">달아오른 정도 <b data-heat>${s.heat}</b> / 10</p><input class="ft-range" data-cfg="heat" type="range" min="0" max="10" step="1" value="${s.heat}"><p class="ft-label">말의 수위</p>${chips('mood', Object.entries(TONES).map(([k, v]) => [`tone:${k}`, v[0]]), (k) => `tone:${s.tone}` === k)}${Object.entries(MOODS).map(([key, [label, opts]]) => `<p class="ft-label">${label}</p>${chips('mood', Object.entries(opts).map(([k, v]) => [`${key}:${k}`, v[0]]), (k) => `${key}:${s.mood[key]}` === k)}`).join('')}` };
    if (ui.edit === 'bible') return { body: `${top('설정집', '', '플링 사람들이 아는 세계는 여기 적힌 것뿐이에요. 비밀 · 반전 · 주인공들의 사생활은 빼고 만들어요')}
<textarea data-bible rows="12" placeholder="비어 있어요. 직접 쓰거나 아래 버튼으로 만들어요 (영어 권장)">${esc(d.bible ?? '')}</textarea>
<span class="ft-tags"><button class="ft-cta" data-act="bible" data-tip="비밀 · 반전 · 주인공들의 사생활은 빼고 짧게 줄여요 (AI 호출 1번)">${busy('bible') ? '만드는 중…' : '요약해서 만들기'}</button><button class="ft-chip" data-act="bible-raw" data-tip="요약 없이 이 챗의 로어북 내용을 통째로 가져와요 (AI 호출 없음). 비밀까지 플링 사람들이 알 수 있고, 플링이 AI를 부를 때마다 전부 들어가요">📚 로어북 그대로 가져오기</button></span>
<label class="ft-field"><span data-tip="설정집이 있을 때 카드도 같이 볼지 정해요">캐릭터 카드 직접 참고</span><select data-cfg="useCard"><option value="0"${s.useCard ? '' : ' selected'}>설정집이 있으면 설정집만</option><option value="1"${s.useCard ? ' selected' : ''}>설정집이 있어도 같이 봄</option></select></label>
<label class="ft-field"><span data-tip="사람을 만들 때 최근 본편 대화를 몇 개까지 볼지. 0이면 안 봐요">챗 참고 (최근 몇 개)</span><input data-cfg="chatN" type="number" min="0" max="50" value="${s.chatN}"></label>
<p class="ft-label">💾 저장한 설정집 · 모든 챗에서 같이 써요</p>
${d.bible ? '<button class="ft-chip" data-act="bible-save">지금 설정집 저장하기</button>' : ''}
${(s.bibleSaved ?? []).map((x, i) => `<div class="ft-line static"><b>${esc(x.label)}</b><button class="ft-chip" data-act="bible-load" data-k="${i}">불러오기</button><button class="ft-mini" data-act="bible-rm" data-k="${i}" aria-label="지우기">✕</button></div>`).join('') || '<p class="ft-sys">아직 저장한 설정집이 없어요</p>'}` };
    if (ui.edit === 'ban') { const b = bans(), row = (f, t, i) => `<div class="ft-line static"><img class="ft-thumb" src="${esc(fileUrl(pack.bots.find((x) => x.file === f)?.face || f))}" alt=""><b>${esc(t === 'b' ? f.split('/').pop().replace(/\.\w+$/, '') : '그림')}</b><button class="ft-chip" data-act="unban" data-k="${t}:${i}">풀기</button></div>`; return { body: `<div class="ft-sub"><button class="ft-back" data-act="edit" data-k="set" aria-label="뒤로">‹</button><b>🚫 안 뜨게 한 것</b><small>${b.pics.length + b.bots.length}개</small></div>${b.bots.map((f, i) => row(f, 'b', i)).join('')}${b.pics.map((f, i) => row(f, 'p', i)).join('')}` }; }
    if (ui.edit === 'set') return { body: `${top('설정')}
<button class="ft-line" data-act="setup-open"><span>⚡ 플링 세팅</span><b>${busy('setup') ? '만드는 중…' : '다시 하기'}</b><i>›</i></button>${(() => { const ln = (k, label, val, tip = '') => `<button class="ft-line" data-act="edit" data-k="${k}"${tip ? ` data-tip="${esc(tip)}"` : ''}><span>${label}</span><b>${esc(val)}</b><i>›</i></button>`; return `${ln('mood', '🎚 분위기', `${(TONES[s.tone] ?? TONES.normal)[0]} · 🔥 ${s.heat}`, '순한맛~미친맛, 말투 · 적극성 · 답장 길이')}${ln('rel', '💔 본편과의 관계', !relOn(d) ? '본편 상대 없음' : `${relWho(d)} · ${REL_MODE.find((x) => x[0] === d.rel.mode)?.[1] ?? ''}${sneaking(d) ? ` · ${d.rel.open ? '들킴' : stageOf(d.rel.sus ?? 0)[1]}` : ''}`, '본편에 연인 · 배우자가 있으면 플링 일이 어떻게 닿을지 정해요')}${ln('bible', '📖 설정집', d.bible ? '있음' : '카드 참고 중', '플링이 아는 세계 정리')}${ln('lib', '🧸 캐릭터 넣기', (lib().pics.length + lib().bots.length + d.mine.length) ? `${lib().pics.length + lib().bots.length + d.mine.length}개` : '그림 · 봇카드 · 설명', '넣어 두면 사람을 찾을 때 AI가 한 번 프로필로 만들어 카드로 띄워요')}${ln('cards', '💾 저장한 카드', (cfg().cardSaved ?? []).length ? `${cfg().cardSaved.length}명` : '저장 · 불러오기', '마음에 든 사람 카드를 저장해 두면 다른 챗에서도 만날 수 있어요')}`; })()}<label class="ft-field"><span data-tip="상관없이: 카드 · 본챗 · 로어북을 안 읽어요. 설정집에 적어 둔 배경이 있으면 그걸, 없으면 현대 도시로 해요">세계관</span><select data-cfg="solo"><option value="0"${s.solo ? '' : ' selected'}>본챗 세계관대로</option><option value="1"${s.solo ? ' selected' : ''}>본챗과 상관없이</option></select></label>
<label class="ft-field"><span data-tip="플링만 다른 연결 프로필로 돌려요. 답 길이는 그 프리셋을 따라요">AI 연결</span><select data-cfg="aux"><option value="">본편과 같은 연결</option>${profiles().map((p) => `<option value="${esc(p.id)}"${p.id === s.aux ? ' selected' : ''}>${esc(nm(p))}</option>`).join('')}</select></label>
<label class="ft-field"><span data-tip="플링 시계는 행동할 때마다 몇 분씩 흘러요">시간 흐름</span><select data-cfg="clock">${[['app', '플링 시계'], ['real', '현실 시간']].map(([k, l]) => `<option value="${k}"${s.clock === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ft-field"><span data-tip="남자들이 문자를 쓰는 언어">대화 언어</span><input data-cfg="lang" value="${esc(s.lang)}"></label>
<label class="ft-field"><span data-tip="세계관과 상관없이 새로 뜨는 남자들의 이름 · 외모 · 분위기를 이 스타일로 맞춰요. 게시판 말투와 문화도 이 나라 커뮤니티를 따라가요 (세계관대로면 그 세계의 나라를 따라가요)">사람들 스타일</span><select data-cfg="origin">${ORIGIN.map(([k, l]) => `<option value="${k}"${(s.origin ?? '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ft-field"><span data-tip="AI는 영어로 쓰고 화면에는 번역해서 보여 줘요">번역</span><select data-cfg="tr">${[['off', '끔 (AI가 바로 그 언어로)'], ['google', '무료 번역 (구글)'], ['st', '실리태번 번역 설정대로']].map(([k, l]) => `<option value="${k}"${s.tr === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
${s.tr !== 'off' ? `<label class="ft-field"><span data-tip="게시판 글은 말투가 중요해서 AI가 커뮤 말투로 번역해요. 새 글 볼 때 AI 호출이 한 번 더 들어요. 구글은 빠르지만 딱딱하게 직역돼요">게시판 번역</span><select data-cfg="btr">${[['ai', 'AI (커뮤 말투)'], ['google', '구글 (빠름)']].map(([k, l]) => `<option value="${k}"${(s.btr ?? 'ai') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
<label class="ft-field"><span data-tip="가운데 창, 오른쪽에 붙이기, 또는 웹사이트처럼 전체 화면. 전체 화면은 넓은 화면에서만 돼요">띄우는 위치</span><select data-cfg="place">${[['center', '가운데'], ['side', '오른쪽에 붙이기'], ['wide', '전체 화면 (큰 화면)']].map(([k, l]) => `<option value="${k}"${s.place === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ft-field"><span data-tip="플링 창에만 쓰는 글꼴이에요">글꼴</span><select data-cfg="font">${FONTS.map(([k, l]) => `<option value="${esc(k)}"${s.font === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="ft-field"><span data-tip="내 컴퓨터에 깔린 글꼴 이름을 적으면 그걸로 보여요">글꼴 직접 입력</span><input data-cfg="fontName" value="${esc(s.fontName)}" placeholder="내 컴퓨터에 깔린 글꼴 이름"></label>
<label class="ft-field"><span data-tip="남녀: 지향 없이 기본 소개팅. 지향 표시: 상대에게 이성애 · 동성애 · 양성애 · 미정과 포지션(왼 · 른)이 붙고, 지향이 안 맞으면 이어지지 않아요">🏳️ 지향 · 포지션 표시</span><select data-cfg="orient"><option value="0"${s.orient ? '' : ' selected'}>남녀 (기본)</option><option value="1"${s.orient ? ' selected' : ''}>지향 표시</option></select></label>
<label class="ft-field"><span data-tip="말풍선을 여러 개 나눠 보낼 수 있게, 마지막으로 보낸 뒤 잠깐 기다렸다가 한꺼번에 답해요. 입력하는 동안엔 계속 기다려요. 기다리는 중에 ↻ 답장 받기를 누르면 바로 받아요">💬 나눠 보내기</span><select data-cfg="wait">${[['now', '끔 (보내면 바로 답장)'], ['short', '켬 (3초 쉬면 답장)'], ['long', '여유 있게 (8초 쉬면 답장)']].map(([k, l]) => `<option value="${k}"${(s.wait ?? 'short') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
${[['ping', '이어진 사람이 먼저 연락', '본편 답이 온 뒤 가끔 이어진 사람이 먼저 말을 걸어요 (AI 호출)'], ['welcome', '모르는 사람이 먼저 말 걸기', '본편 답이 온 뒤 가끔 모르는 사람이 먼저 말을 걸어요 (AI 호출)'], ['leave', '상대가 나가기', '호감이 0이 되면 상대가 대화방을 나가요'], ['crossed', '스친 인연', '새로 뜨는 카드 한두 장에 「어디서 몇 번 스쳤다」가 붙고, 상대도 그걸 알고 말을 걸어요'], ['see', '사진 인식', '내가 올린 진짜 사진을 AI가 직접 봐요. 묘사는 안 적어도 돼요 (사진마다 인식 호출 1번, 실리태번 이미지 캡션 설정의 연결을 써요)'], ...(apHas() ? [['autopic', '오토픽 사진', '상대가 보낸 사진을 오토픽으로 진짜 그려요. 묘사 글은 그대로 같이 떠요 (그림 생성 호출)'], ['nopicArt', '얼굴 없는 프사 그리기', '가끔 얼굴 대신 노을 · 차 · 거울 셀카 같은 사진을 프사로 건 사람이 떠요. 켜면 그 사진을 오토픽으로 그려요 (사람 찾기 한 번에 최대 1장). 끄면 글자로만 보여요']] : [])].map(([k, l, tp]) => `<label class="ft-field"><span data-tip="${tp}">${l}</span><select data-cfg="${k}"><option value="1"${s[k] ? ' selected' : ''}>켬</option><option value="0"${s[k] ? '' : ' selected'}>끔</option></select></label>`).join('')}

<label class="ft-field"><span data-tip="게시판에서 「새 글 보기」를 누를 때 한 번에 올라오는 글 수">게시판 새 글 수</span><input data-cfg="boardN" type="number" min="3" max="15" value="${clamp(Number(s.boardN) || 6, 3, 15)}"></label>
<label class="ft-field"><span data-tip="새 글마다 달리는 댓글의 최대 수예요. 내 글에 달리는 댓글도 이걸 따라요. 0이면 댓글 없이 글만 와요">글마다 댓글 수</span><input data-cfg="boardC" type="number" min="0" max="15" value="${bC()}"></label>

<label class="ft-field"><span data-tip="호감도가 이만큼 차면 「직접 만나고 싶어 해요」가 떠요. 불장난은 더 빨리, 진지는 더 늦게 떠요">만남 이벤트 호감도</span><input data-cfg="eventAt" type="number" min="20" max="100" value="${s.eventAt}"></label>
<label class="ft-field col"><span data-tip="남자들이 문자를 쓰는 기본 방식이에요. 영어로 적어요. 고치지 않으면 늘 최신 기본값을 써요">플링 프롬프트 (영어)</span><textarea data-cfg="prompt" rows="8">${esc(promptOf())}</textarea></label>
<label class="ft-field col"><span data-tip="플링의 모든 AI 호출 끝에 붙어요. 비워 두면 안 붙어요">추가 지침</span><textarea data-cfg="extra" rows="4" placeholder="비워 두면 안 붙어요">${esc(s.extra)}</textarea></label>
<button class="ft-quiet" data-act="reset-prompt">프롬프트 기본값으로</button>
${bans().pics.length + bans().bots.length ? `<button class="ft-line" data-act="edit" data-k="ban"><span>🚫 안 뜨게 한 그림 · 봇</span><b>${bans().pics.length + bans().bots.length}개</b><i>›</i></button>` : ''}
<p class="ft-label" data-tip="이 챗의 플링 기록만 고른 부분씩 지워요. 다른 챗과 설정은 그대로예요. 되돌릴 수 없어요">🧹 이 챗에서 골라 비우기</p><span class="ft-tags">${WIPE.map(([k, l]) => `<button class="ft-chip" data-act="wipe" data-k="${k}">${l}</button>`).join('')}</span>` };
    const t = tasteWords(d), line = (k, label, val, tip = '') => `<button class="ft-line" data-act="edit" data-k="${k}"${tip ? ` data-tip="${esc(tip)}"` : ''}><span>${label}</span><b>${esc(val)}</b><i>›</i></button>`;
    const full = Math.round(fullness(d) * 100), rv = ratedMe(d);
    // 🫧 "더 보기": bubbles to tap, each its own colour
    const bub = (k, ic, label, val, tip, tone) => `<button class="ft-bub ${tone}" data-act="edit" data-k="${k}"${tip ? ` data-tip="${esc(tip)}"` : ''}><i>${ic}</i><b>${label}</b><small>${esc(val)}</small></button>`;
    // 🫧 the 나 tab as an app's profile page: a header, then soft sections of bubbles; nothing in it changed but the look
    const changed = d.judge && d.judge.sig != null && d.judge.sig !== profSig(d);
    const head = `<div class="ft-mehead"><span class="ft-meav">${myPic()}</span><div class="ft-meinfo"><b>${esc(myName())}</b>${d.judge ? `<button class="ft-metier" data-act="edit" data-k="judge" data-tip="${changed ? '심사 뒤로 프로필이 바뀌었어요. 다시 받으면 지금 프로필로 매겨져요' : '회원들이 매긴 점수예요. 눌러서 다시 받거나 직접 정할 수 있어요'}">${gem(gradeOf(d.judge.score)[1])}${gradeText(d.judge)} · ${esc(rankJ(d.judge))}${changed ? ' · ✏️' : ''}</button>` : '<small>아직 심사 전이에요</small>'}<div class="ft-mebadges">${d.me.auto ? '<em>🎲 자동 작성</em>' : ''}${d.me.hide?.all ? '<em>🙈 비공개</em>' : ''}${d.me.alias ? '<em>🎭 가명</em>' : ''}</div></div><div class="ft-ring" style="--p:${full}" data-tip="많이 채울수록 좋아요를 더 받아요"><b>${full}<small>%</small></b><small>완성도</small></div></div>`;
    const sec = (title, body, tip = '') => `<section class="ft-sec"><h4${tip ? ` data-tip="${esc(tip)}"` : ''}>${title}</h4>${body}</section>`;
    const tog = (act, ic, label, on, tip) => `<button class="ft-tg${on ? ' on' : ''}" data-act="${act}" data-tip="${esc(tip)}"><i>${ic}</i><b>${label}</b><span class="ft-sw${on ? ' on' : ''}"></span></button>`;
    const infoV = (() => { const v = [d.me.height ? `${d.me.height}cm` : '', ...INFO.map(([k, , o]) => o.find((x) => x[0] === (d.me.info ?? {})[k])?.[1] ?? '')].filter(Boolean); return v.length ? `${v.slice(0, 2).join(' · ')}${v.length > 2 ? ` 외 ${v.length - 2}` : ''}` : '적어 보기'; })();
    const wantV = [d.want.on.length ? `♥ ${d.want.on.slice(0, 2).map(ko).join(' · ')}${d.want.on.length > 2 ? ` 외 ${d.want.on.length - 2}` : ''}` : '', d.want.off.length ? `✕ ${d.want.off.length}개` : ''].filter(Boolean).join('  ') || '골라 보기';
    return { body: `${head}${d.judge ? '' : `<button class="ft-quizcard" data-act="edit" data-k="judge"><b>🧐 프로필 심사 받기</b><small>심사를 받아야 새 사람을 찾을 수 있어요. 등급이 높을수록 루비를 크게 받아요</small><span class="ft-ready">${[['📷 사진', (d.me.pics ?? []).length], ['✍️ 한 줄 소개', d.me.bio], ['✨ 특성 3개', (d.me.tags ?? []).length >= 3]].map(([l, ok]) => `<em class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${l}</em>`).join('')}</span></button>${d.me.auto ? '' : '<button class="ft-quizfill" data-act="edit" data-k="quiz">🎲 귀찮으면 1분 성향 검사로 채우기</button>'}`}
${sec('👤 기본', `<label class="ft-field col"><span data-tip="플링에서 쓰는 이름이에요. 비우면 페르소나 이름을 써요">플링 이름</span><input data-me="name" value="${esc(d.me.name ?? '')}" placeholder="${d.me.alias ? '가명 · 별명을 적어 주세요' : esc(c.name1)}"></label>
<div class="ft-tgs">${tog('alias', '🎭', '가명으로 쓰기', !!d.me.alias, '진짜 이름은 전달되지 않고 가명만 보여요. 상대도 가명인 걸 알아서 좋아요와 호감이 조금 줄 수 있어요')}${tog('ori-sw', '🏳️', '지향 · 포지션', oriOn(), '켜면 상대에게 이성애 · 동성애 · 양성애 · 미정과 포지션이 붙고, 지향이 안 맞으면 이어지지 않아요')}</div>
<p class="ft-label" data-tip="상대가 나를 어떻게 보는지, 지향이 맞는지가 이걸로 정해져요">내 성별</p>${chips('mysex', [['f', '👩 여자'], ['m', '👨 남자']], (k) => mySex(d) === k)}
${oriOn() ? `<p class="ft-label" data-tip="상대 포지션이 정해져 있으면 같은 쪽끼리는 잘 안 맞아요. 다시 누르면 상관없음">내 포지션</p>${chips('mypos', POS.map((x) => [x[0], x[1]]), (k) => myPos(d) === k)}` : ''}
<p class="ft-label" data-tip="플링에 온 이유예요. 같은 걸 원하는 사람과 더 잘 이어져요">위시</p>${chips('wish', WISH, (k) => d.me.wish === k)}`)}
${sec(`📷 내 사진 <small>${(d.me.pics ?? []).length}/${MY_PICS}${hid(d, 'pics') ? ' · 🙈' : ''}</small>`, myPicsView(d), '첫 장이 대표 사진, 나머지는 앨범이에요. 진짜 사진 · 그린 사진 · 글로만 된 사진 다 돼요. 묘사를 달면 상대가 그걸 보고 얘기해요')}
${sec('✍️ 소개', `<label class="ft-field col"><span data-tip="카드 맨 위에 보이는 한 줄이에요. 상대가 첫 말을 걸 때 자주 이걸 보고 말해요">한 줄 소개</span><input data-me="bio" value="${esc(d.me.bio)}" placeholder="프로필에 보일 한 줄"></label>
<label class="ft-field col"><span data-tip="상대에게 그대로 보여요">자세한 소개</span><textarea data-me="more" rows="3" placeholder="나이 · 하는 일 · 외모 · 좋아하는 것 등">${esc(d.me.more ?? '')}</textarea></label>
${qaView(d)}`)}
${sec('🧩 나를 채우기', `<div class="ft-bubs">${bub('tags', '✨', '내 특성', [...d.me.tags.map(ko), d.me.wealth ? ko(d.me.wealth) : ''].filter(Boolean).slice(0, 3).join(' · ') || '골라 주세요', '나를 나타내는 성격 · 외모예요 (8개까지). 상대가 끌리는 것과 겹치면 더 잘 이어져요', 't1')}${bub('info', '📋', '자세한 정보', infoV, '키 · 체형 · MBTI · 생활 · 연애 스타일. 고르기만 하면 돼요', 't2')}${bub('hobby', '🎨', '취미 · 관심사', (d.me.hobbies ?? []).map((k) => HOBBY.find((x) => x[0] === k)?.[1]).filter(Boolean).join(' · ') || '골라 보기', '상대가 보고 얘기를 꺼내요', 't3')}${bub('cats', '➕', '추가 항목', cats(d).map((k) => k.name).join(' · ') || '만들어 보기', '이 세계관에만 있는 항목. 만들면 플링 사람들 모두에게 한 번에 채워져요', 't4')}${bub('saved', '💾', '저장한 프로필', (cfg().meSaved ?? []).length ? `${cfg().meSaved.length}개` : '저장 · 불러오기', '지금 프로필을 저장해 두면 다른 챗에서 그대로 불러올 수 있어요', 't2')}${rv.length ? bub('rated', '⭐', '받은 후기', `${ratedAvg(d)} · ${rv.length}개`, '', 't4') : ''}</div>`)}
${sec('💘 이끌림', `<div class="ft-bubs one">${bub('want', '💘', '좋아요 · 싫어요', wantV, '내가 끌리는 것(♥)과 싫은 것(✕)이에요. 새 사람 카드와 그림이 이쪽으로 기울어요', 't1')}</div>
<label class="ft-field col"><span data-tip="새 사람을 이 동네에서 찾아요. 거리(km)도 여기 기준이에요">📍 찾는 동네</span><input data-me="area" value="${esc(d.me.area ?? '')}" placeholder="비우면 지금 있는 곳 근처"></label>
<label class="ft-field col"><span data-tip="AI가 새 사람을 만들 때 참고해요. 다 맞추지는 않아요">희망 조건</span><input data-want="cond" value="${esc(d.want.cond ?? '')}" placeholder="키 · 직업 · 재산 등 바라는 조건"></label>
<p class="ft-label" data-tip="새 사람들의 나이대예요. 안 고르면 섞여요">나이</p>${chips('age', AGES, (k) => d.want.ages.includes(Number(k)))}
${t.up.length ? `<p class="ft-label">요즘 취향</p><p class="ft-taste">${t.up.map((k) => `<em>${esc(ko(k))}</em>`).join('')}</p>` : ''}`)}
${sec('🫧 더 보기', `<div class="ft-bubs">${bub('quiz', '🎲', '1분 성향 검사', d.me.auto ? '다시 하기' : '질문 20개로 자동 작성', '질문 20개에 답하면 프로필이 채워져요', 't1')}${bub('secret', '🤫', '몰래 원하는 것', (d.me.secret ?? []).length ? (d.me.secret ?? []).map((k) => DESIRES.find((x) => x[0] === k)?.[1]).join(' · ') : '골라 보기', '서로 맞물릴 때만 「서로 통해요」로 보여요', 't2')}${bub('mybook', '📚', '로어북으로 프로필', '자동 작성', '로어북에 적힌 내 설정으로 프로필을 채워요', 't3')}${bub('hide', '🙈', '비공개', HIDE.filter(([k]) => d.me.hide?.[k]).map(([, l]) => l).join(' · ') || '없음', '보여 주기 싫은 부분을 숨겨요. 점수는 내려가요', 't4')}</div>
<button class="ft-line ft-setline" data-act="edit" data-k="set"><span>⚙️ 설정</span><b></b><i>›</i></button>`)}` };
}
// ⚡ a redraw changes only what changed: the same posts, bubbles and pictures stay on screen untouched (no reload, no flicker,
// no animation replayed); only new or different parts are swapped in. Keyed rows (a post, a bubble, a chat) are matched by key
const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-pid') || n.getAttribute('data-key') || '' : '');
function morphKids(a, b) {
    const keyed = new Map(); for (const n of a.childNodes) { const k = keyOf(n); if (k) keyed.set(k, n); }
    let i = 0;
    for (const nb of [...b.childNodes]) {
        const cur = a.childNodes[i] ?? null, k = keyOf(nb);
        let m = null;
        if (k) { m = keyed.get(k) ?? null; if (m && m.nodeName !== nb.nodeName) m = null; if (m) keyed.delete(k); }
        else if (cur && !keyOf(cur) && cur.nodeType === nb.nodeType && cur.nodeName === nb.nodeName) m = cur;
        if (m) { if (m !== cur) a.insertBefore(m, cur); morphNode(m, nb); } else a.insertBefore(nb, cur);
        i++;
    }
    while (a.childNodes.length > i) a.lastChild.remove();
}
function morphNode(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.isEqualNode(b) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName)) return;
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    // form fields come back the way a fresh page would draw them; render() then puts back what was being typed
    if (a.tagName === 'TEXTAREA') { if (a.value !== b.value) a.value = b.value; return; }
    if (a.tagName === 'INPUT') { if (a.type !== 'file' && a.value !== b.value) a.value = b.value; if (a.checked !== b.checked) a.checked = b.checked; return; }
    morphKids(a, b);
    if (a.tagName === 'SELECT') { const v = [...b.options].find((o) => o.selected)?.value ?? b.options[0]?.value; if (v != null && a.value !== v) a.value = v; }
}
function morph(box, html) {
    const t = document.createElement('template'); t.innerHTML = html;
    if (!box.firstChild) { box.append(t.content); return; }
    morphKids(box, t.content);
}
function render() {
    const box = $('fate'); if (!box) return; trList.length = 0;
    // 🖥 the big-screen version: the whole window, like a website; only where the screen is wide enough
    const wide = cfg().place === 'wide' && innerWidth >= 900;
    box.classList.toggle('open', ui.open); box.classList.toggle('side', cfg().place === 'side'); box.classList.toggle('wide', wide); if (!ui.open) return;
    applyFont(box);
    const d = data();
    // ⚡ the setup is for every chat, so it shows even before a chat is open
    if (!d && (!cfg().setupDone || ui.setup)) { box.classList.remove('full', 'wide'); const v = setupView(null); box.innerHTML = `<header>${v.head}<button class="ft-x" data-act="close" aria-label="닫기" title="닫기">✕</button></header><div class="ft-body ft-v-first">${v.body}</div>`; return; }
    if (!d) { box.classList.remove('full', 'wide'); box.innerHTML = '<header><span class="ft-logo">fling</span><button class="ft-x" data-act="close" aria-label="닫기" title="닫기">✕</button></header><div class="ft-body"><div class="ft-empty"><p>채팅을 먼저 열어 주세요</p></div></div>'; return; }
    const TITLE = { talk: '대화', board: '게시판', me: '나', ruby: '루비', surf: '서핑' };
    // big screen: the talk tab opens on the latest conversation instead of an empty half
    if (wide && ui.view === 'talk' && !ui.who) { ui.who = Object.values(d.people).filter((p) => p.status !== 'gone').sort((x, y) => (y.at ?? 0) - (x.at ?? 0))[0]?.id ?? ''; const r = d.people[ui.who]; if (r?.unread) { r.unread = 0; save(); } }   // the room opened for me is read like one I opened
    const ce = ui.cedit ? cardsOf(d, ui.cedit)[0] : null; if (!ce) ui.cedit = '';
    const first = !cfg().setupDone || !!ui.setup;
    let v0 = first ? setupView(d) : ce ? cardEditView(ce, d) : ui.view === 'talk' ? talkView(d) : ui.view === 'surf' ? surfView(d) : ui.view === 'note' ? noteView(d) : ui.view === 'inbox' ? inboxView(d) : ui.view === 'board' ? boardView(d) : ui.view === 'me' ? meView(d) : { body: ui.view === 'ruby' ? rubyView(d) : ui.view === 'likes' ? likesView(d) : meetView(d) };
    // big screen: the chat list and the open room side by side
    if (wide && ui.view === 'talk' && !ce && !first) {
        const room = ui.who && d.people[ui.who] ? v0 : null, who = ui.who; ui.who = ''; const list = talkView(d); ui.who = who;
        const pp = room && !ui.prof ? d.people[ui.who] : null;
        v0 = { body: `<div class="ft-split${pp ? ' three' : ''}${room ? ' rail' : ''}"><div class="ft-list"><h2 class="ft-title">대화</h2>${list.body}</div>${pp ? `<section class="ft-pcol">${profView(pp, d)}</section>` : ''}<section class="ft-room">${room ? `<div class="ft-rhead">${room.head}</div><div class="ft-rscroll">${room.body}</div>${room.foot ?? ''}` : '<div class="ft-empty"><p>왼쪽에서 대화를 골라 주세요</p></div>'}</section></div>` };
    }
    const v = first || ce || (wide && ui.view === 'talk') || v0.head || !TITLE[ui.view] || (ui.view === 'me' && ui.edit) ? v0 : { ...v0, body: `<h2 class="ft-title">${TITLE[ui.view]}</h2>${v0.body}` };
    const head = v.head ?? `<span class="ft-logo">fling<svg viewBox="0 0 34 20" aria-hidden="true"><path d="M1 14c6 0 7-10 13-10 5 0 5 7 1 7-4 0-3-8 4-8 6 0 8 9 14 9"/></svg><small class="ft-clock">${clockKo(now(d))}</small></span>${likers(d).length && !d.royal ? `<button class="ft-likes${ui.view === 'likes' ? ' on' : ''}" data-act="view" data-k="likes" aria-label="나를 좋아한 사람" title="나를 먼저 좋아한 사람들">💗 ${likers(d).length}</button>` : ''}${NOTE_TAB[ui.view] ? `<button class="ft-mini ft-pen${cfg().notes?.[ui.view]?.t ? ' on' : ''}" data-act="inote" data-k="${ui.view}" title="${NOTE_TAB[ui.view]} 추가 지시" aria-label="${NOTE_TAB[ui.view]} 추가 지시">✎</button>` : ''}${stoppers.size ? '<button class="ft-stop" data-act="stop" title="생성 중지" aria-label="생성 중지">■ 중지</button>' : ''}<button class="ft-ruby${ui.view === 'ruby' ? ' on' : ''}" data-act="view" data-k="ruby" aria-label="루비 ${d.rubies}개" title="루비 · 뽑기 · 미션 · 쓰는 곳">${ruby(d.rubies)}</button>`;
    const NAV_TIP = { meet: '새 사람 카드를 넘기며 찾아요', talk: '이어진 사람들과 문자해요', surf: '프로필 없는 랜덤 익명 채팅이에요', board: '익명 커뮤 · 쪽지함 · 인기 랭킹', me: '내 프로필 · 이끌림 · 설정' };
    const ICON = { meet: '<path d="M12 21s-7-4.6-7-10.2A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7 2.8C19 16.4 12 21 12 21z"/>', talk: '<path d="M4 5h16v11H10l-6 4z"/>', surf: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3 0 4 0"/>', board: '<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>' };
    const nav = v.head && !wide ? '' : `<nav>${wide ? `<span class="ft-logo">fling<small class="ft-clock">${clockKo(now(d))}</small></span>` : ''}${[['meet', '만나기'], ['talk', '대화'], ['surf', '서핑'], ['board', '게시판'], ['me', '나']].map(([k, l]) => `<button class="${ui.view === k || (k === 'board' && (ui.view === 'inbox' || ui.view === 'note')) ? 'on' : ''}" data-act="view" data-k="${k}" data-lbl="${l}" title="${NAV_TIP[k]}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${l}${(k === 'talk' && unreadAll()) || (k === 'board' && (noteUnread(d) || bUnread(d))) || (k === 'surf' && d.surf?.unread) ? '<i class="ft-dot"></i>' : ''}</button>`).join('')}${wide ? navSide(d) : ''}</nav>`;
    const keep = !!document.activeElement?.closest?.('#fate .ft-send');
    // what is being typed survives a redraw (an answer arriving, a menu opening): the message draft, and the field the cursor is in
    const where = [ui.view, ui.who, ui.note, ui.edit, ui.attach, ui.inote, ui.post, ui.cedit].join('|'), draftOf = () => box.querySelector('form[data-act="send"] input, form[data-act="post"] input:not([type="file"]), form[data-act="b-comment"] input:not([type="file"])');
    const sigOf = (el) => `${el.tagName}|${el.closest('form')?.dataset.act ?? ''}|${[...el.attributes].filter((x) => x.name.startsWith('data-') || x.name === 'name').map((x) => `${x.name}=${x.value}`).join('&')}`;
    const ae = document.activeElement, typed = !!ae && box.contains(ae) && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !['file', 'range', 'number'].includes(ae.type)));
    const was = box.dataset.where === where ? { draft: draftOf()?.value ?? '', ...(typed ? { sig: sigOf(ae), v: ae.value, a: ae.selectionStart, b: ae.selectionEnd } : {}) } : null;
    const np = ui.inote?.startsWith('p:') ? d.people[ui.inote.slice(2)] : null, nk = np ? '' : NOTE_TAB[ui.inote] ? ui.inote : '';
    const inote = np || nk ? `<div class="ft-inote"><b>✎ ${np ? `${esc(nm(np))}님에게` : `${NOTE_TAB[nk]} 탭`} 추가 지시</b><small>AI에게만 전해져요. 비워 두면 안 붙어요</small><textarea data-inote rows="4" placeholder="${np ? '예: 반말로, 질투가 많게, 회사 얘기는 피하기' : '예: 다들 좀 더 적극적으로, 대학생이 많게'}">${esc(np ? np.noteT ?? '' : cfg().notes?.[nk]?.t ?? '')}</textarea><div><button class="ft-cta" data-act="inote-save">저장</button><button class="ft-quiet" data-act="inote-x">닫기</button></div></div>` : '';
    const main = `<header>${head}<button class="ft-x" data-act="close" aria-label="닫기" title="닫기">✕</button></header>${inote}<div class="ft-body ft-v-${first ? 'first' : ce ? 'cedit' : ui.view}">${v.body}</div>${v.foot ?? ''}`;
    const keepY = ui.del ? box.querySelector('.ft-thread')?.parentElement?.scrollTop ?? null : null;
    // 📝 a half-written message stays with its own room when I hop to another one, like a messenger's drafts
    const room = [ui.view, ui.who, ui.note, ui.post].join('|'), oldRoom = box.dataset.room;
    if (oldRoom && oldRoom !== room) { const dv = draftOf()?.value?.trim(); ui.drafts ??= {}; if (dv) ui.drafts[oldRoom] = draftOf().value; else delete ui.drafts[oldRoom]; }
    // reading back up through the thread: a redraw (his next text, a timer) does not yank me to the bottom
    const th0 = box.querySelector('.ft-thread')?.parentElement, h0 = th0?.scrollHeight ?? 0, up = !!th0 && !ui.jump && th0.scrollHeight - th0.scrollTop - th0.clientHeight > 140;
    // the same page redrawn (a button, a toggle, an answer arriving) stays where it was scrolled to
    const SCROLLERS = ['.ft-body', '.ft-list', '.ft-pcol', '.ft-rscroll'], page = [ui.view, ui.who, ui.note, ui.edit, ui.cedit, ui.prof, ui.album, ui.match, first, wide, ui.view === 'board' ? `${ui.post}|${!!ui.bc}|${ui.btab}` : ''].join('|');   // opening a post's comments, an attachment or a note box is still the same page
    const ys = box.dataset.page === page ? SCROLLERS.map((q) => box.querySelector(q)?.scrollTop ?? 0) : null;
    morph(box, wide ? `${nav}<div class="ft-main">${main}</div>` : `${main}${nav}`);
    box.dataset.page = page;
    if (ys) SCROLLERS.forEach((q, i) => { const el = box.querySelector(q); if (el && ys[i]) el.scrollTop = ys[i]; });
    // a different page starts at the top (the board list comes back to where I left it)
    else SCROLLERS.forEach((q) => { const el = box.querySelector(q); if (el) el.scrollTop = q === '.ft-body' && ui.view === 'board' && !ui.post && !ui.bc ? ui.bY ?? 0 : 0; });
    box.classList.toggle('full', !wide && !!box.querySelector('.ft-v-meet > .ft-deck'));
    if (wide && ui.who) box.querySelector(`.ft-list .ft-row[data-k="${CSS.escape(ui.who)}"]`)?.classList.add('sel');
    const th = box.querySelector('.ft-thread'), samePage = ys != null;
    if (th) {
        const sc = th.parentElement;
        if (keepY != null) sc.scrollTop = keepY;
        else if (up && samePage) { if (sc.scrollHeight > h0 + 4) { const nb = document.createElement('button'); nb.className = 'ft-newmsg'; nb.dataset.act = 'to-bottom'; nb.textContent = '새 메시지 ↓'; th.append(nb); } }
        else {
            sc.scrollTop = sc.scrollHeight;
            // 📍 just opened with a pile of unread texts: start at the line, not past it
            const mk = ui.readJump && th.querySelector('.ft-unread'); if (mk) { const gap = mk.getBoundingClientRect().top - sc.getBoundingClientRect().top; if (gap < 0) sc.scrollTop += gap - 12; }
        }
    }
    ui.readJump = false;
    ui.jump = false; box.dataset.room = room;
    if (ui.drafts?.[room] && box.dataset.room === room) { const i = draftOf(); if (i && !i.value) { i.value = ui.drafts[room]; } delete ui.drafts[room]; }
    if (keep) box.querySelector('.ft-send input')?.focus();
    box.dataset.where = where;
    if (was?.draft) { const i = draftOf(); if (i && !i.value) i.value = was.draft; }
    if (was?.sig) {
        const el = [...box.querySelectorAll('input, textarea')].find((x) => sigOf(x) === was.sig);
        if (el) {
            // a field outside a form saves on "change"; typing carried over a redraw is saved when the cursor leaves
            if (el.value !== was.v) { el.value = was.v; if (!el.closest('form')) el.addEventListener('blur', () => el.dispatchEvent(new Event('change', { bubbles: true })), { once: true }); }
            el.focus(); try { el.setSelectionRange(was.a, was.b); } catch (e) { /* not a text field */ }
        }
    }
    for (const bar of box.querySelectorAll('.ft-phbar')) { const id = bar.querySelector('button')?.dataset.k, p = d.people[id] ?? d.deck.find((x) => x.id === id); for (const src of p ? photos(p) : []) if (!seenPics.has(src)) { seenPics.add(src); new Image().src = src; } }
    badge();
}
// a chosen font is loaded once from the web; a typed name uses whatever the computer has
const fontName = () => { const s = cfg(); return s.fontName.trim() || (s.font === 'theme' ? '' : s.font || 'FateParkDahyeon'); };
const fontOf = () => { const name = fontName(); return name ? `"${name.replace(/"/g, '')}", sans-serif` : ''; };
function applyFont(box) {
    const s = cfg(), web = !s.fontName.trim() && s.font && s.font !== 'theme', name = fontName();
    box.style.fontFamily = fontOf();
    box.classList.toggle('hand', name === 'FateParkDahyeon');
    if (web && !$(`fate-font-${s.font.replace(/\W/g, '')}`)) {
        const l = document.createElement('link'); l.id = `fate-font-${s.font.replace(/\W/g, '')}`; l.rel = 'stylesheet';
        l.href = s.font === 'Pretendard' ? 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css' : `https://fonts.googleapis.com/css2?family=${s.font.replace(/ /g, '+')}&display=swap`;
        document.head.appendChild(l);
    }
}
function toggleIn(arr, k, max) { const i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else if (arr.length < max) arr.push(k); else toast(`${max}개까지 고를 수 있어요`); }
const sure = (q) => !globalThis.confirm || globalThis.confirm(q);
// 💬 opening one room: from the list, a match, a card, or a tap on his note at the top of the screen
function enterRoom(d, k) {
    if (ui.who !== k) ui.readMark = null;
    ui.match = ''; ui.view = 'talk'; ui.del = null; ui.who = k; ui.prof = false; ui.album = false; ui.attPic = ''; ui.menu = ui.plus = ui.myOpen = false; ui.attach = ''; ui.quote = ''; ui.mOpen = !!d.people[k]?.mission && !d.people[k].mission.claimed;
    const r = d.people[k];
    // 📍 two or more unread texts: a line marks where reading picks up, the way messengers do
    if (r && (r.unread ?? 0) >= 2) { let n = r.unread, i = r.msgs.length; while (i > 0 && n > 0) { i--; if (!r.msgs[i].me && !r.msgs[i].sys) n--; } if (r.msgs[i]) { ui.readMark = { id: k, m: r.msgs[i] }; ui.readJump = true; } }
    if (r) r.unread = 0;
    if (r && !r.msgs.filter((m) => !m.sys).at(-1)?.me && r.msgs.some((m) => !m.sys)) r.readAt ??= now(d);
    if (r?.status === 'gone' && !cfg().leave) { r.status = r.was === 'story' ? 'story' : 'match'; delete r.was; r.like = Math.max(r.like, 5); r.msgs.push({ sys: true, t: '다시 대화할 수 있어요' }); delete r.redo; setStory(); }
    save();
}
// 🔔 a tap on a note about him: Fling opens (if it was closed) on his room
function goRoom(id) {
    const d = data(false); if (!d?.people?.[id]) return;
    ui.inote = ''; ui.cedit = ''; ui.edit = ''; ui.note = ''; ui.post = ''; ui.bc = false; ui.zap = false; ui.review = ''; ui.dateFix = '';
    enterRoom(d, id); ui.jump = true;
    if (!ui.open) toggle(true); else render();
}
function onClick(e) {
    // 🗑 picking what to delete: the first tap marks one bubble, the second stretches the mark to there, a third starts over
    const row = ui.del && e.target.closest?.('[data-del]');
    if (row) { const i = Number(row.dataset.del), x = ui.del; if (x.a == null || x.a !== x.b) x.a = x.b = i; else x.b = i; return render(); }
    const b = e.target.closest?.('[data-act]'); if (!b || b.tagName === 'FORM') return;
    const act = b.dataset.act, k = b.dataset.k, d = data();
    if (act === 'del-go') return delRange(k);
    if (act === 'del-x') { ui.del = null; return render(); }
    if (act === 'del') { ui.del = { a: null, b: null }; ui.menu = ui.plus = ui.mOpen = ui.myOpen = false; ui.attach = ''; return render(); }
    if (act === 'stop') { stopAll(); return; }
    if (act === 'tr') { const m = trList[Number(k)]; if (m && !b.disabled) reTr(m, b); return; }
    if (act === 'close') { ui.open = false; if (cfg().setupDone) { ui.setup = false; ui.su = null; } }
    else if (act === 'su-go') { if (busy('setup')) return; const call = setupCalls(); setupSave(); if (call) setupRun(); return render(); }
    // 🙈 no profiles, no calls: just look through the donated men as their cards are
    else if (act === 'su-lite') { setupSave(); cfg().lite = true; saveCfg(); ui.view = 'meet'; ui.edit = ''; if (data(false) || ctx().chatId) { render(); return findBots(); } return render(); }
    else if (/^su-(world|sex|ori|pos|lang|spice|speed|flaw|surfy|block|welcome|prof)$/.test(act)) { ui.su ??= {}; const q = act.slice(3); ui.su[q] = k; (ui.su.touched ??= []).push(q); if (q === 'sex' && k === 'm' && !ui.su.touched.includes('ori')) { ui.su.ori = 'on'; ui.su.touched.push('ori'); } if (q === 'spice') for (const x of ['flaw', 'surfy']) if (!ui.su.touched.includes(x)) ui.su[x] = SPICE[k][1][x]; return render(); }
    // 🎲 every answer at random (who I am and the world stay as they are; my profile comes from the dice, never from a call)
    else if (act === 'su-dice') { ui.su ??= {}; const r = (k) => { const o = SU_Q[k][1].filter(([x]) => k !== 'prof' || x !== 'book'); return o[Math.floor(Math.random() * o.length)][0]; }; for (const k of ['ori', 'pos', 'spice', 'speed', 'flaw', 'surfy', 'block', 'welcome']) ui.su[k] = r(k); ui.su.prof = 'dice'; ui.su.touched = [...new Set([...(ui.su.touched ?? []), 'ori', 'pos', 'spice', 'speed', 'flaw', 'surfy', 'block', 'welcome', 'prof'])]; toast('🎲 전부 굴렸어요 · 마음에 안 드는 것만 바꿔요'); return render(); }
    else if (act === 'view') { ui.nBack = ''; if (k === 'board') { ui.post = ''; ui.bc = false; ui.bmenu = ''; } if (k === 'meet' && d && d.judge && d.midDay !== dayOf(d)) later0(midCard); ui.nsel = null; ui.inote = ''; ui.cedit = ''; ui.del = null; ui.view = k; ui.who = ''; ui.prof = false; ui.album = false; ui.attPic = ''; ui.edit = ''; ui.match = ''; ui.drawn = ''; ui.zap = false; ui.review = ''; ui.menu = ui.plus = ui.mOpen = ui.myOpen = false; ui.attach = ''; if (k === 'board' && d && !d.board.length && !(d.boardLog ?? []).length && !d.boardSeen) { d.boardSeen = true; save(); boardMore(); } }
    else if (!d) return;
    if (d && act !== 'close' && act !== 'room') activeMe(d);
    if (d) fade(d);
    if (act === 'find') return findPeople();
    else if (act === 'bots') return findBots();
    else if (act === 'more') { if (Date.now() - swiped < 300) return; ui.more = !ui.more; }
    else if (act === 'heart' || act === 'pass') return swipe(act === 'heart');
    else if (act === 'zap') ui.zap = !ui.zap;
    else if (act === 'snap') { const m = apFind(d, k); if (!apHas()) toast('오토픽이 켜져 있어야 그릴 수 있어요'); else if (m) apGo(m); }
    else if (act === 'ph') {
        ui.ph ??= {}; ui.ph[k] = Number(b.dataset.i) || 0;
        // only the picture changes, in place: nothing else moves and the box keeps its height
        const p = d.people[k] ?? [...d.deck, ...(d.passed ?? [])].find((x) => x.id === k), holder = b.closest('.ft-card, .ft-hero'), img = holder?.querySelector(':scope > img');
        if (p && img) {
            if (holder.classList.contains('ft-hero') && !img.style.height) Object.assign(img.style, { height: `${img.getBoundingClientRect().height}px`, objectFit: 'cover', objectPosition: 'top' });
            img.src = photos(p)[ui.ph[k]] ?? p.img;
            holder.querySelectorAll('.ft-phbar button').forEach((x, i) => x.classList.toggle('on', i === ui.ph[k]));
            return;
        }
    }
    else if (act === 'rewind') return rewind();
    else if (act === 'cold-go' || act === 'cold-skip') return coldGo(act === 'cold-go');
    else if (act === 'quick') { const id = ui.match; ui.match = ''; ui.view = 'talk'; ui.who = id; render(); return send(k); }
    else if (act === 'boost') { if (!d.boost) { if (d.rubies < COST.boost) return toast('루비가 모자라요'); d.rubies -= COST.boost; d.boost = true; save(); } }
    else if (act === 'quote') { ui.quote = k; ui.prof = false; }
    else if (act === 'unquote') ui.quote = '';
    else if (act === 'board-more') return boardMore();
    else if (act === 'b-up' || act === 'b-dn') { const p = d.board.find((x) => x.id === k), v = act === 'b-up' ? 1 : -1; if (p) { p.up = p.up === v ? 0 : v; bestUp(d); save(); } }
    else if (act === 'b-save') { const p = d.board.find((x) => x.id === k); if (p) { p.saved = !p.saved; toast(p.saved ? '🔖 저장했어요. 대화방 사람들도 이 글을 알아요' : '저장을 뺐어요'); save(); } }
    else if (act === 'b-menu') ui.bmenu = ui.bmenu === k ? '' : k;
    else if (act === 'b-open' || act === 'b-goto') {
        const p = d.board.find((x) => x.id === k); if (!p) return toast('지나간 글이라 화면에서 내려갔어요'); delete p.unread;
        if (!ui.post && !ui.bc) ui.bY = $('fate')?.querySelector('.ft-body')?.scrollTop ?? 0;
        ui.post = k; ui.reTo = null; ui.bmenu = ''; ui.bc = false; ui.view = 'board'; if (p.tag === '19') (ui.see19 ??= []).push(k);
        if (cfg().cmtOpen) { if (cnt(p) > p.comments.length) boardFill(k); else if (stale(p, d) && !busy(`c:${k}`)) boardFollow(k); }
    }
    else if (act === 'b-close') { ui.post = ''; ui.reTo = null; ui.cPh = false; ui.cPic = ''; ui.cLook = ''; }
    else if (act === 'b-re') ui.reTo = ui.reTo === k ? null : k;
    else if (act === 'btab') { ui.view = 'board'; ui.note = ''; ui.nsel = null; ui.btab = k; ui.bLim = 15; ui.bmenu = ''; ui.bY = 0; if (k === 'noti') save(); }
    else if (act === 'b-lim') ui.bLim = (ui.bLim ?? 15) + 15;
    else if (act === 'b-idset') ui.idEdit = !ui.idEdit;
    else if (act === 'b-gemhide') { d.gemHide = !d.gemHide; save(); }
    else if (act === 'b-vote') { const [pid, i] = k.split(':'), p = d.board.find((x) => x.id === pid); if (p?.poll && p.poll.my == null) { p.poll.my = Number(i); p.poll.n ??= p.poll.o.map(() => 0); p.poll.n[Number(i)] = (p.poll.n[Number(i)] ?? 0) + 1; save(); } }
    else if (act === 'anc') { const el = $('fate')?.querySelector(`[data-cn="${CSS.escape(k)}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } return; }
    else if (act === 'bc-open' && !handleSet(d)) { ui.post = ''; ui.bc = false; ui.idEdit = true; toast('🪪 게시판 아이디를 먼저 정해 주세요'); }
    else if (act === 'bc-open') { ui.bc = true; ui.bcRef = null; ui.bcAsk = null; ui.bmenu = ''; }
    else if (act === 'bc-x') { ui.bc = false; ui.bcAsk = null; }
    else if (act === 'bc-tag') ui.bcTag = ui.bcTag === k ? '' : k;
    else if (act === 'bc-poll') ui.bcPoll = ui.bcPoll ? null : ['', ''];
    else if (act === 'bc-poll-add') { if (ui.bcPoll && ui.bcPoll.length < 4) ui.bcPoll.push(''); }
    else if (act === 'bc-tea') { ui.bcTea = ui.bcTea != null ? null : ''; if (ui.bcTea === '') ui.bcTag = 'tea'; }
    else if (act === 'bc-quote' || act === 'bc-part') { ui.bc = true; ui.bcAsk = null; ui.bmenu = ''; ui.post = ''; ui.bcRef = { pid: k, kind: act === 'bc-part' ? 'part' : 'quote' }; if (act === 'bc-part') ui.bcTag ||= d.board.find((x) => x.id === k)?.tag || ''; }
    else if (act === 'bc-ref-x') ui.bcRef = null;
    else if (act === 'bc-post') return bcPost();
    else if (act === 'pub-card') return pubCard(k);
    else if (act === 'ask-note') {
        const n = d.bnoti?.find((x) => x.id === k); if (!n?.ask) return;
        const id = `nq${n.id}`; d.notes ??= {};
        d.notes[id] ??= { id, who: 'anon_asker', post: cut(`(the anonymous question he sent to the user's Ask box) ${n.ask}`, 600), mine: true, myH: myHandle(d), msgs: [], ask: '', unread: 0, at: Date.now() };
        n.read = true; ui.view = 'note'; ui.note = id; ui.plus = false; ui.attach = ''; ui.attPic = ''; save();
    }
    else if (act === 'ask-ans') { ui.view = 'board'; ui.bc = true; ui.bcAsk = k; ui.bcRef = null; ui.bcTea = null; ui.bcPoll = null; ui.bcTag = 'q'; }
    else if (act === 'noti-go') { const n = d.bnoti?.find((x) => x.id === k); if (n) n.read = true; if (n?.note && d.notes?.[n.note]) { ui.view = 'note'; ui.note = n.note; d.notes[n.note].unread = 0; } else if (n?.pid && d.board.some((x) => x.id === n.pid)) { ui.post = n.pid; ui.reTo = null; } else if (n?.pid) toast('지나간 글이라 화면에서 내려갔어요'); save(); }
    else if (act === 'keep') ui.match = '';
    else if (act === 'room') enterRoom(d, k);
    else if (act === 'back') { ui.who = ''; ui.myOpen = false; ui.del = null; }
    else if (act === 'prof') { ui.prof = !ui.prof; ui.album = false; ui.menu = false; }
    else if (act === 'album') { ui.album = !ui.album; ui.prof = false; ui.menu = false; }
    else if (act === 'att-pic-x') ui.attPic = '';
    else if (act === 'menu') { ui.menu = !ui.menu; ui.mOpen = ui.myOpen = false; }
    else if (act === 'plus') { ui.plus = !ui.plus; ui.menu = false; }
    else if (act === 'att') { ui.attach = k; ui.plus = false; ui.attDraw = false; if (k !== 'photo') ui.attPic = ''; }
    else if (act === 'att-draw') ui.attDraw = !ui.attDraw;
    else if (act === 'm-open') { ui.mOpen = !ui.mOpen; ui.menu = ui.myOpen = false; }
    else if (act === 'm-claim' || act === 'm-pass') { ui.menu = false; return missionClaim(k, act === 'm-pass'); }
    else if (act === 'date-yes' || act === 'date-no') return dateAnswer(ui.who, k, act === 'date-yes');
    else if (act === 'pin-card') {
        const c = d.deck.find((x) => x.id === k); if (!c) return; d.pins ??= [];
        if (d.pins.some((x) => x.id === k)) { d.pins = d.pins.filter((x) => x.id !== k); toast('📌 찜을 뺐어요'); }
        else { if (d.pins.length >= 5) return toast('📌 찜은 5명까지예요'); if (d.rubies < COST.pin) return toast('루비가 모자라요'); d.rubies -= COST.pin; const x = JSON.parse(JSON.stringify(c)); delete x.pinned; delete x.again; d.pins.push(x); toast(`📌 ${nm(c)}님을 찜했어요 · 넘겨도 가끔 다시 떠요`); }
        save();
    }
    else if (act === 'play') { cfg().play = k; saveCfg(); }
    else if (act === 'flaw') { cfg().flaw = k; saveCfg(); }
    else if (act === 'block') { cfg().block = k === 'on'; saveCfg(); }
    else if (act === 'surfy') { cfg().surfy = k; saveCfg(); }
    else if (act === 'guests') { cfg().guests = k; saveCfg(); }
    else if (act === 'stalker-off') { if (d?.stalker && sure(`${d.stalker.h}을(를) 떼어낼까요? 이 챗에서 더는 안 나타나요`)) { d.stalker.off = true; save(); } }
    else if (act === 'bset') ui.bset = !ui.bset;
    else if (act === 'go-judge') { ui.view = 'me'; ui.edit = 'judge'; }
    else if (act === 'rank-open') {
        const x = ranking(d).find((y) => y.n === Number(k)); if (!x) return;
        if (d.royal) return toast('로얄매칭 중이라 다른 사람 프로필은 못 열어요');
        const live = Object.values(d.people).find((q) => q.status !== 'gone' && ((x.bot && q.botFile === x.bot) || (x.id && q.id === x.id)));
        if (blockedBy(d, { id: x.id, botFile: x.bot })) return toast('🚫 나를 차단한 사람이에요');
        if (live) { ui.view = 'talk'; ui.who = live.id; ui.prof = true; return render(); }
        let c = [...d.deck, ...(d.passed ?? [])].find((q) => (x.bot && q.botFile === x.bot) || (x.id && q.id === x.id));
        if (!c && x.bot) c = rankCard(d, x);
        if (!c) return toast('지금은 프로필을 볼 수 없어요');
        d.deck = [c, ...d.deck.filter((q) => q.id !== c.id)]; d.passed = (d.passed ?? []).filter((q) => q.id !== c.id); ui.view = 'meet'; ui.more = true; save();
    }
    else if (act === 'hide-date') { cfg().hideDate = k === '1'; saveCfg(); }
    else if (act === 'h-set') {
        const v = String(ui.newH ?? $('fate')?.querySelector('[data-handle]')?.value ?? '').replace(/\s+/g, '_').replace(/[<>"']/g, '').trim().slice(0, 20), first = !handleSet(d);
        if (!v) return toast('아이디를 적어 주세요');
        if (!first && v === myHandle(d)) { ui.idEdit = false; ui.newH = undefined; return render(); }
        const taken = [...d.board, ...(d.boardLog ?? [])].some((p) => !p.mine && (p.who === v || (p.comments ?? []).some((c) => c.who === v)));
        if (taken) return toast('게시판에 이미 있는 아이디예요');
        if (!first) { if (d.rubies < COST.handle) return toast(`아이디를 바꾸려면 ${COST.handle} 루비가 필요해요`); d.rubies -= COST.handle; }
        d.handle = v; d.handleSet = true; ui.newH = undefined; ui.idEdit = false; save();
        toast(first ? `🪪 ${v}(으)로 시작해요` : `🪪 ${v}(으)로 바꿨어요 · 다들 새 사람으로 알아요`);
    }
    else if (act === 'jadu-cmt') { cfg().jaduCmt = !cfg().jaduCmt; saveCfg(); }
    else if (act === 'cmt-open') { cfg().cmtOpen = !cfg().cmtOpen; saveCfg(); }
    else if (act === 'bfun') { const l = cfg().bfun ??= [], i = l.indexOf(k); if (i < 0) l.push(k); else l.splice(i, 1); saveCfg(); }
    else if (act === 'jlv') { cfg().judgeLv = k; saveCfg(); }
    else if (act === 'mood') { const [key, v] = k.split(':'); if (key === 'tone') cfg().tone = v; else cfg().mood[key] = v; saveCfg(); }
    else if (act === 'invite') { ui.menu = false; return invite(k); }
    else if (act === 'gift') { ui.plus = false; return gift(k); }
    else if (act === 'skip') { ui.plus = false; return skip(k); }
    else if (act === 'my') { ui.myOpen = !ui.myOpen; ui.menu = ui.mOpen = false; }
    else if (act === 'royal') { ui.menu = false; return royal(k); }
    else if (act === 'reveal') return reveal(k);
    else if ((act === 'accept' || act === 'later' || act === 'leave') && !d.people[k]) ui.who = '';   // he faded away a moment ago
    else if (act === 'accept') { d.people[k].status = 'match'; save(); }
    else if (act === 'later') { d.people[k].ask = false; save(); }
    else if (act === 'leave') { if (d.people[k].status === 'knock' || sure(`${nm(d.people[k])}님과의 대화방을 나갈까요?`)) { if (d.royal === k) d.royal = ''; delete d.people[k]; ui.who = ''; save(); setStory(); } }
    else if (act === 'surf') return surfStart();
    else if (act === 'surf-out') { d.surf = null; save(); }
    else if (act === 'likes-open') { const h = likers(d).filter((c) => !c.shown && !c.peek); if (h.length) { if (d.rubies < COST.likes) return toast('루비가 모자라요'); d.rubies -= COST.likes; h.forEach((c) => { c.peek = true; }); save(); } }
    else if (act === 'like-back') likeBack(d, k);
    else if (act === 'date-fix') { ui.dateFix = ui.dateFix === k ? '' : k; ui.menu = false; }
    else if (act === 'review') { ui.review = ui.review === k ? '' : k; ui.stars = d.people[k]?.review?.n ?? 0; ui.menu = false; }
    else if (act === 'stars') ui.stars = Number(k);
    else if (act === 'night') { const p = d.people[k]; if (p) { if (p.night) { delete p.night; p.msgs.push({ sys: true, t: '🌙 오늘 밤만을 껐어요' }); } else { p.night = { at: now(d), turn: turnNo() }; p.msgs.push({ sys: true, t: '🌙 오늘 밤만 · 아침이 되면 대화방이 사라져요' }); } ui.menu = false; save(); } }
    else if (act === 'note') { ui.nBack = ui.post || ''; ui.bmenu = ''; return render(noteOpen(d, k)); }
    else if (act === 'c-note') { ui.nBack = ui.post || ''; return render(noteOpenC(d, k)); }
    else if (act === 'n-back') { ui.view = 'board'; ui.post = d.board.some((x) => x.id === ui.nBack) ? ui.nBack : ''; ui.nBack = ''; ui.note = ''; }
    else if (act === 'note-open') { ui.nBack = ui.view === 'board' ? ui.post || '' : ''; ui.view = 'note'; ui.note = k; ui.plus = false; ui.attach = ''; ui.attPic = ''; }
    else if (act === 'n-sel') ui.nsel = ui.nsel ? null : [];
    else if (act === 'n-pick') { const l = ui.nsel ?? (ui.nsel = []), i = l.indexOf(k); if (i < 0) l.push(k); else l.splice(i, 1); }
    else if (act === 'n-all') { const ids = Object.keys(d.notes ?? {}); ui.nsel = (ui.nsel ?? []).length === ids.length ? [] : ids; }
    else if (act === 'n-del') { const l = (ui.nsel ?? []).filter((id) => d.notes?.[id] && !busy(blindJob(id)) && !busy(`u:${id}`)); if (!l.length) return toast('지울 쪽지를 골라 주세요'); if (sure(`쪽지 ${l.length}개를 지울까요?`)) { for (const id of l) delete d.notes[id]; ui.nsel = Object.keys(d.notes).length ? [] : null; save(); } }
    else if (act === 'to-bottom') { const sc = $('fate')?.querySelector('.ft-thread')?.parentElement; b.remove(); if (sc) sc.scrollTop = sc.scrollHeight; return; }
    else if (act === 'n-move') { const b = d.notes?.[k]; if (b?.him && (b.meOpen || b.pub) && !b.gone) return unveil(k); }
    else if (act === 'n-gift') { ui.plus = false; const b = blindOf(d, k); if (!b || b.gone) return render(); if (busy(blindJob(k)) || busy(`u:${k}`)) { toast('답을 기다리는 중이에요'); return render(); } if (d.rubies < COST.gift) { toast('루비가 모자라요'); return render(); } d.rubies -= COST.gift; return push({ me: true, t: `(sent you ${COST.gift} rubies)`, v: `◆ 루비 ${COST.gift}개 보냄` }); }
    else if (act === 'n-me') { ui.plus = false; const b = d.notes?.[k]; if (!b || b.gone || b.pub || b.meOpen) return render(); if (busy(blindJob(k)) || busy(`u:${k}`)) { toast('답을 기다리는 중이에요'); return render(); } if (!sure('상대에게 내 플링 프로필을 보여 줄까요? 상대 정체는 그대로 가려져요')) return render(); b.meOpen = true; b.msgs.push({ sys: true, t: '👤 내 프로필을 보여 줬어요' }); return push({ me: true, t: '(showed you my Fling profile)', v: '👤 내 프로필을 보냈어요' }); }
    else if (act === 'note-out') { if (sure('이 쪽지를 지울까요?')) { delete d.notes?.[k]; ui.view = Object.keys(d.notes ?? {}).length ? 'inbox' : 'board'; ui.note = ''; save(); } }
    else if (act === 'reveal-ask') return revealAsk(k);
    else if (act === 'reveal-yes' || act === 'reveal-no') return revealAnswer(k, act === 'reveal-yes');
    else if (act === 'm-ask') { ui.plus = false; if (!busy(k)) reply(k, true, true); return; }
    else if (act === 'draw') return draw();
    else if (act === 'redo') { ui.menu = false; return reroll(k); }
    else if (act === 'retry') { if (!busy(k) && !holdNow(k)) reply(k); return; }
    else if (act === 'blind-retry') { if (!busy(blindJob(k)) && !busy(`u:${k}`) && !holdNow(blindJob(k))) blindReply(k); return; }
    else if (act === 'bible') return makeBible();
    else if (act === 'bible-raw') { if (!d.bible || sure('지금 설정집을 로어북 내용으로 바꿀까요?')) rawBible(); return; }
    else if (act === 'me-book') { const m = d.me; if (!(m.bio || m.more || m.tags.length) || sure('지금 적어 둔 소개 · 특성 · 취미 · 신상이 로어북 내용으로 바뀌어요. 할까요?')) meFromBook(); return; }
    else if (act === 'bible-del') { delete d.bible; save(); }
    else if (act === 'bible-save') { if (!d.bible) return; const c = ctx(), s = cfg(), label = cut(c.groupId ? (c.groups?.find((g) => g.id === c.groupId)?.name ?? '그룹') : (c.characters?.[c.characterId]?.name ?? '설정집'), 20); s.bibleSaved = [{ label, t: d.bible, at: Date.now() }, ...(s.bibleSaved ?? []).filter((x) => x.label !== label)].slice(0, 10); saveCfg(); toast('💾 설정집을 저장했어요'); }
    else if (act === 'bible-load') { const x = cfg().bibleSaved?.[Number(k)]; if (x && (!d.bible || sure('이 챗의 설정집을 저장한 걸로 바꿀까요?'))) { d.bible = x.t; save(); setStory(); toast('불러왔어요'); } }
    else if (act === 'bible-rm') { const s = cfg(); if (s.bibleSaved?.[Number(k)] && sure('저장한 설정집을 지울까요?')) { s.bibleSaved.splice(Number(k), 1); saveCfg(); } }
    else if (act === 'lib-del') { const l = lib(); l.pics = l.pics.filter((x) => x.id !== k); l.bots = l.bots.filter((x) => x.id !== k); saveCfg(); mergeLib(); }
    else if (act === 'mypic-del' && d) { (d.me.pics ?? []).splice(Number(k), 1); save(); }
    else if (act === 'qa-pick') ui.qaPick = !ui.qaPick;
    else if (act === 'qa-add' && d) { d.me.qa ??= []; if (d.me.qa.length < 3 && !d.me.qa.some((x) => x.q === k)) d.me.qa.push({ q: k, a: '' }); ui.qaPick = false; delete d.me.auto; save(); render(); setTimeout(() => $('fate')?.querySelector(`[data-qa="${d.me.qa.length - 1}"]`)?.focus(), 0); return; }
    else if (act === 'qa-del' && d) { (d.me.qa ?? []).splice(Number(k), 1); save(); }
    else if (act === 'mp-add') { ui.mpAdd = !ui.mpAdd; if (!ui.mpAdd) { ui.mpLook = ''; ui.mpDraw = false; } }
    else if (act === 'mp-x') { ui.mpAdd = false; ui.mpLook = ''; ui.mpDraw = false; }
    else if (act === 'mp-drawsw') ui.mpDraw = !ui.mpDraw;
    else if (act === 'mp-main' && d) { const ps = d.me.pics ?? [], x = ps.splice(Number(k), 1)[0]; if (x) { ps.unshift(x); save(); toast('대표 사진을 바꿨어요'); } }
    else if (act === 'mp-draw' && d) { const x = d.me.pics?.[Number(k)]; if (x?.art) apGo(x); }
    else if (act === 'mp-text' && d) {
        const look = String(ui.mpLook ?? $('fate')?.querySelector('[data-mpnew]')?.value ?? '').trim().slice(0, 200); if (!look) return toast(ui.mpDraw ? '어떤 사진을 그릴지 적어 주세요' : '어떤 사진인지 적어 주세요');
        d.me.pics ??= []; if (d.me.pics.length >= MY_PICS) return toast(`${MY_PICS}장까지예요`); delete d.me.auto;
        const x = { look, lookEn: '' }, draw = ui.mpDraw && apHas(); d.me.pics.push(x); ui.mpAdd = false; ui.mpLook = ''; ui.mpDraw = false; save();
        toEn(look).then((en) => { x.lookEn = en; if (draw) { myDraw(x, en || look); apGo(x); } save(); render(); });
    }
    else if (act === 'mine-del') {
        const [m] = d.mine.splice(Number(k), 1); save();
        // a photo uploaded for him goes too, unless he already came out as a card and still uses it
        const keep = Object.values(d.people).some((p) => p.img === m?.avatar) || [...d.deck, ...(d.passed ?? [])].some((c) => c.img === m?.avatar);
        if (m?.avatar?.startsWith('/user/images/fate/') && !keep) fetch('/api/images/delete', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ path: m.avatar.slice(1) }) }).catch(() => {});
    }
    else if (act === 'edit') { if (k === 'quiz' && !d.me.auto && (d.me.bio || d.me.tags.length || (d.me.hobbies ?? []).length) && !sure('검사를 마치면 지금 적어 둔 한 줄 소개 · 특성 · 취미 · 이끌림이 검사 결과로 바뀌어요 (고른 외모는 그대로예요). 할까요?')) return; ui.edit = k; if (k === 'quiz') { ui.qi = 0; ui.qa = []; } }
    else if (act === 'quiz-start') { ui.edit = 'quiz'; ui.qi = 0; ui.qa = []; }
    else if (act === 'quiz') { ui.qa = [...(ui.qa ?? []).slice(0, ui.qi ?? 0), Number(k)]; ui.qi = (ui.qi ?? 0) + 1; if (ui.qi >= QUIZ.length) { applyQuiz(d, ui.qa); save(); ui.edit = ''; toast('🎲 프로필이 자동으로 채워졌어요'); } }
    else if (act === 'quiz-back') ui.qi = Math.max(0, (ui.qi ?? 0) - 1);
    else if (act === 'pub') ui.pub = !ui.pub;
    else if (act === 'inote') ui.inote = ui.inote === k ? '' : k;
    else if (act === 'pnote') { ui.menu = false; ui.inote = `p:${k}`; }
    else if (act === 'rel-has') { relOf(d).has = k === 'yes'; save(); setStory(); }
    else if (act === 'rel-kind') { relOf(d).kind = k; save(); setStory(); }
    else if (act === 'rel-mode') { const r = relOf(d); r.mode = k; if (k === 'open' || k === 'apart') { r.open = false; delete r.pend; delete r.pendAt; } save(); setStory(); }
    else if (act === 'rel-speed') { relOf(d).speed = k; save(); }
    else if (act === 'rel-trace') { relOf(d).trace = k; save(); }
    else if (act === 'rel-kdef') { relOf(d).kdef = k; save(); }
    else if (act === 'rel-fine') { e.preventDefault(); ui.relFine = !ui.relFine; }
    else if (act === 'rel-alone') { const s = cfg(); s.alone = k ? k === '1' : !s.alone; saveCfg(); setStory(); }
    else if (act === 'rel-alv') { cfg().aloneLv = k; saveCfg(); setStory(); }
    else if (act === 'rel-peek') { cfg().peek = k; saveCfg(); }
    else if (act === 'rel-knows' && d?.people?.[k]) { const p = d.people[k]; ui.menu = false; p.knows = !knowsOf(p, d); save(); toast(p.knows ? `💔 ${nm(p)}님이 내 상대를 알아요` : `${nm(p)}님은 내 상대를 몰라요`); }
    else if (act === 'rel-res') { const r = relOf(d); r.res = k; r.open = false; if (k === 'forgive') r.sus = 55; else if (k === 'hide') r.sus = 65; else if (k === 'open') { r.mode = 'open'; r.sus = 0; } else if (k === 'end') r.sus = 0; r.why = []; r.traces = []; save(); setStory(); }
    else if (act === 'alone' && d?.people?.[k]) { const p = d.people[k]; ui.menu = false; p.alone = !aloneOf(p); save(); setStory(); toast(p.alone ? `👥 ${nm(p)}님과의 만남엔 본편 캐릭터가 안 끼어들어요` : `본편 캐릭터가 다시 끼어들 수 있어요`); }
    else if (act === 'pin' && d?.people?.[k]) { const p = d.people[k]; ui.menu = false; if (p.pin) delete p.pin; else p.pin = Date.now(); save(); }
    else if (act === 'mute' && d?.people?.[k]) { const p = d.people[k]; ui.menu = false; if (p.mute) delete p.mute; else p.mute = true; save(); toast(p.mute ? `🔕 ${nm(p)}님 알림을 껐어요` : `🔔 ${nm(p)}님 알림을 켰어요`); }
    else if (act === 'inote-x') ui.inote = '';
    else if (act === 'inote-save') {
        const t = String($('fate')?.querySelector('[data-inote]')?.value ?? '').trim().slice(0, 1500), key = ui.inote, p = key?.startsWith('p:') ? d.people[key.slice(2)] : null; ui.inote = '';
        const put = (en) => { if (p) { if (t) { p.noteT = t; p.noteEn = en; } else { delete p.noteT; delete p.noteEn; } save(); } else if (NOTE_TAB[key]) { const n = (cfg().notes ??= {}); if (t) n[key] = { t, en }; else delete n[key]; saveCfg(); } render(); };
        put(''); if (t) toEn(t).then((en) => { if (en) put(en); });
        toast(t ? '✎ 추가 지시를 저장했어요' : '✎ 추가 지시를 지웠어요');
    }
    else if (act === 'bpic-x') { ui.bPic = ''; ui.bLook = ''; ui.bPh = false; ui.bDraw = false; }
    else if (act === 'cph') { ui.cPh = !(ui.cPh || ui.cPic); if (!ui.cPh) { ui.cPic = ''; ui.cLook = ''; } }
    else if (act === 'cmpic-x') { ui.cPh = false; ui.cPic = ''; ui.cLook = ''; }
    else if (act === 'bph') { ui.bPh = !(ui.bPh || ui.bPic); if (!ui.bPh) { ui.bPic = ''; ui.bLook = ''; ui.bDraw = false; } }
    else if (act === 'bdraw') ui.bDraw = !ui.bDraw;
    else if (act === 'add-kind') { ui.addKind = k; if ((k === 'desc' || k === 'link') && !ui.lore?.books) loreBooks(); }
    else if (act === 'cpub') ui.cpub = !ui.cpub;
    else if (act === 'b-del') { if (busy(`c:${k}`)) return toast('답글을 기다리는 중이에요'); if (!sure('이 글을 지울까요?')) return; d.board = d.board.filter((x) => x.id !== k); if (ui.post === k) ui.post = ''; ui.bmenu = ''; save(); }
    else if (act === 'c-del') { const [pid, ci, ri] = k.split(':'), p = d.board.find((x) => x.id === pid), c = p?.comments?.[Number(ci)]; if (!c) return; if (busy(`c:${pid}`)) return toast('답글을 기다리는 중이에요'); if (ri != null) c.re?.splice(Number(ri), 1); else p.comments.splice(Number(ci), 1); ui.reTo = null; save(); }
    else if (act === 'b-man' || act === 'man') {
        const man = act === 'man' ? k : d.board.find((x) => x.id === k)?.man; if (!man) return;
        const live = Object.values(d.people).find((p) => p.name === man && p.status !== 'gone');
        if (live) { ui.view = 'talk'; ui.who = live.id; ui.prof = true; }
        else { const c = [...d.deck, ...(d.passed ?? [])].find((x) => x.name === man); if (!c) return toast('지금은 프로필을 볼 수 없어요'); d.deck = [c, ...d.deck.filter((x) => x.id !== c.id)]; d.passed = (d.passed ?? []).filter((x) => x.id !== c.id); ui.view = 'meet'; ui.more = true; save(); }
    }
    else if (act === 'alias') { d.me.alias = !d.me.alias; save(); setStory(); if (d.me.alias && !d.me.name?.trim()) toast('플링 이름 칸에 가명을 적어 주세요'); }
    else if (act === 'hide') { d.me.hide ??= {}; d.me.hide[k] = !d.me.hide[k]; save(); }
    else if (act === 'mytag') { toggleIn(d.me.tags, k, 8); delete d.me.auto; save(); }
    else if (act === 'hobby') { d.me.hobbies ??= []; toggleIn(d.me.hobbies, k, 8); delete d.me.auto; save(); }
    else if (act.startsWith('info-') && d) { const f = act.slice(5); d.me.info ??= {}; d.me.info[f] = d.me.info[f] === k ? '' : k; delete d.me.auto; save(); }
    else if (act === 'wealth') { d.me.wealth = d.me.wealth === k ? '' : k; delete d.me.auto; save(); }
    else if (act === 'secret') { d.me.secret ??= []; toggleIn(d.me.secret, k, 6); save(); }
    else if (act === 'judge') return judge();
    else if (act === 'need-judge') { ui.view = 'me'; ui.edit = 'judge'; }
    else if (act === 'cat-add') { const v = (n) => document.querySelector(`#fate [data-catnew="${n}"]`)?.value ?? ''; if (!v('name').trim()) return toast('항목 이름을 적어 주세요'); catAdd(v('name'), v('mine')); }
    else if (act === 'cat-del') { if (globalThis.confirm && !globalThis.confirm('이 항목을 지울까요?')) return; d.cats = cats(d).filter((x) => x.id !== k); save(); setStory(); }
    else if (act === 'me-save') { const s = cfg(), label = (d.me.name?.trim() || myName()) + (d.me.bio ? ` · ${cut(d.me.bio, 14)}` : ''); s.meSaved = [{ label, me: JSON.parse(JSON.stringify(d.me)), want: JSON.parse(JSON.stringify(d.want)), at: Date.now() }, ...(s.meSaved ?? [])].slice(0, 12); saveCfg(); toast('💾 프로필을 저장했어요'); }
    else if (act === 'me-load') { const x = cfg().meSaved?.[Number(k)]; if (x && sure('이 챗의 내 프로필을 저장한 걸로 바꿀까요?')) { d.me = { ...d.me, ...JSON.parse(JSON.stringify(x.me)) }; d.want = { ...d.want, ...JSON.parse(JSON.stringify(x.want ?? {})) }; save(); setStory(); toast('불러왔어요'); ui.edit = ''; } }
    else if (act === 'me-del') { const s = cfg(); if (s.meSaved?.[Number(k)] && sure('저장한 프로필을 지울까요?')) { s.meSaved.splice(Number(k), 1); saveCfg(); } }
    else if (act === 'card-keep') { ui.menu = false; keepCard(k); }
    else if (act === 'card-block') { if (sure('이 사람을 차단할까요? 이 챗에서 다시 안 떠요')) { cardBlock(k); ui.cedit = ''; } }
    else if (act === 'setup-open') { ui.setup = true; ui.su = null; }
    else if (act === 'cedit') { ui.menu = false; ui.cedit = k; }
    else if (act === 'cedit-x') ui.cedit = '';
    else if (act === 'cpic-x') return cardPic(ui.cedit, '');
    else if (act === 'ban-pic') { if (sure('이 그림을 다시 안 뜨게 할까요? 이 사람에게는 다른 그림이 붙어요')) banPic(ui.cedit); }
    else if (act === 'ban-bot') { if (sure('이 사람을 다시 안 뜨게 할까요? 이미 대화 중이면 대화방은 그대로 남아요')) banBot(ui.cedit); }
    else if (act === 'unban') { const [t, i] = k.split(':'), l = bans()[t === 'b' ? 'bots' : 'pics']; l.splice(Number(i), 1); saveCfg(); if (!bans().pics.length && !bans().bots.length) ui.edit = 'set'; }
    else if (act === 'card-load') loadCard(Number(k));
    else if (act === 'card-del') { const s = cfg(); if (s.cardSaved?.[Number(k)] && sure('저장한 카드를 지울까요?')) { s.cardSaved.splice(Number(k), 1); saveCfg(); } }
    else if (act === 'own-now') makeOwn(k);
    else if (act === 'mysex') { d.me.sex = k; save(); setStory(); }
    else if (act === 'ori-sw') { cfg().orient = !oriOn(); saveCfg(); setStory(); }
    else if (act === 'mypos') { if (myPos(d) === k) d.me.pos = ''; else d.me.pos = k; save(); setStory(); }
    else if (act === 'wish') { d.me.wish = d.me.wish === k ? '' : k; delete d.me.auto; save(); }
    else if (act === 'want') { if (d.want.on.includes(k)) { d.want.on = d.want.on.filter((x) => x !== k); d.want.off.push(k); } else if (d.want.off.includes(k)) d.want.off = d.want.off.filter((x) => x !== k); else d.want.on.push(k); delete d.me.auto; save(); }
    else if (act === 'on') { toggleIn(d.want.on, k, 99); d.want.off = d.want.off.filter((x) => x !== k); delete d.me.auto; save(); }
    else if (act === 'off') { toggleIn(d.want.off, k, 99); d.want.on = d.want.on.filter((x) => x !== k); delete d.me.auto; save(); }
    else if (act === 'age') { toggleIn(d.want.ages, Number(k), 3); save(); }
    else if (act === 'reset-prompt') { cfg().prompt = ''; saveCfg(); }
    else if (act === 'wipe') {
        const w = WIPE.find((x) => x[0] === k); if (!w || !sure(`이 챗의 ${w[2]} 지울까요? 되돌릴 수 없어요`)) return;
        if (k === 'all') { delete ctx().chatMetadata[KEY]; ui.edit = ''; ui.view = 'meet'; }
        else if (k === 'meet') { d.deck = []; d.passed = []; d.undo = null; d.cold = null; d.taste = {}; d.pins = []; for (const x of ['botsSeen', 'botsDealt', 'zaps', 'picTaste']) delete d[x]; const held = new Set(Object.values(d.people).map((x) => packFile(x.img)).filter(Boolean)); d.usedPics = (d.usedPics ?? []).filter((f) => held.has(f)); }
        else if (k === 'talk') { d.people = {}; d.royal = ''; ui.who = ''; ui.match = ''; }
        else if (k === 'surf') d.surf = null;
        else if (k === 'board') { d.board = []; d.posts = []; d.notes = {}; d.boardLog = []; delete d.pubCards; d.bnoti = []; d.hg = {}; d.midWho = []; delete d.ev; delete d.midDay; for (const c of [...d.deck, ...(d.passed ?? []), ...Object.values(d.people)]) { delete c.alt; delete c.mid; delete c.midT; } ui.post = ''; ui.note = ''; ui.bc = false; ui.nsel = null; ui.btab = 'new'; }
        else if (k === 'me') { d.me = { bio: '', tags: [], wealth: '' }; d.want = { ages: [], on: [], off: [] }; delete d.judge; }
        save(); setStory(); toast(`${w[1]} 비웠어요`);
    }
    render();
}
function onChange(e) {
    const t = e.target, s = cfg(), d = data();
    if (t.dataset?.rel === 'who' && d) { relOf(d).who = t.value.trim().slice(0, 40); save(); setStory(); return; }
    if (t.dataset?.alibi && d?.people?.[t.dataset.alibi]) { const p = d.people[t.dataset.alibi], v = t.value.trim().slice(0, 120); p.alibi = v; if (!v) { delete p.alibiEn; save(); setStory(); return; } myEn(v).then((en) => { if (p.alibi === v) { p.alibiEn = en || v; save(); setStory(); } }); return; }
    if (t.dataset?.handle !== undefined && d) { const v = t.value.replace(/\s+/g, '_').replace(/[<>"']/g, '').trim().slice(0, 20); if (v) ui.newH = v; return; }
    if (t.dataset?.bctea !== undefined) { ui.bcTea = t.value; return render(); }
    if (t.dataset?.height !== undefined && d) { const v = Number(t.value); d.me.height = v > 144 ? v : 0; save(); return render(); }
    if (t.dataset?.libAdd !== undefined && t.files?.length) return addLib(t.files);
    if (t.dataset?.bpic !== undefined && t.files?.[0]) { if (busy('bpic')) return; const job = begin('bpic'); render(); upPic(t.files[0], 'board').then((u) => { ui.bPic = u; see(u); }).catch((e) => toast(`사진을 못 올렸어요: ${e?.message ?? e}`)).finally(() => { done('bpic', job); render(); $('fate')?.querySelector('[data-blook]')?.focus(); }); return; }
    if (t.dataset?.blook !== undefined) { ui.bLook = t.value; return; }
    if (t.dataset?.clook !== undefined) { ui.cLook = t.value; return; }
    if (t.dataset?.cmpic !== undefined && t.files?.[0]) { if (busy('cmpic')) return; const job = begin('cmpic'); render(); upPic(t.files[0], 'board').then((u) => { ui.cPic = u; see(u); }).catch((e) => toast(`사진을 못 올렸어요: ${e?.message ?? e}`)).finally(() => { done('cmpic', job); render(); $('fate')?.querySelector('[data-clook]')?.focus(); }); return; }
    if (t.dataset?.attPic !== undefined && t.files?.[0]) { if (busy('attpic')) return; const job = begin('attpic'); render(); upPic(t.files[0], 'chat').then((u) => { ui.attPic = u; see(u); }).catch((e) => toast(`사진을 못 올렸어요: ${e?.message ?? e}`)).finally(() => { done('attpic', job); render(); }); return; }
    if (t.dataset?.cpic !== undefined && t.files?.[0]) { if (busy('cpic') || !ui.cedit) return; const job = begin('cpic'), id = ui.cedit, cid = here(); render(); upPic(t.files[0], 'card').then((u) => { if (here() === cid) cardPic(id, u); }).catch((e) => toast(`사진을 못 올렸어요: ${e?.message ?? e}`)).finally(() => { done('cpic', job); render(); }); return; }
    if (t.dataset?.mypicAdd !== undefined && t.files?.[0]) return addMyPic(t.files[0]);
    if (t.dataset?.mpnew !== undefined) { ui.mpLook = t.value; return; }
    if (t.dataset?.qa !== undefined && d?.me?.qa?.[Number(t.dataset.qa)]) { const x = d.me.qa[Number(t.dataset.qa)], v = String(t.value).trim().slice(0, 300); x.a = v; x.aEn = ''; save(); if (v) toEn(v).then((en) => { if (x.a === v) { x.aEn = en || ''; save(); } }); return; }
    if (t.dataset?.metxt !== undefined && d?.me) { d.me.txtOnly = t.value === '1'; save(); if (!d.me.txtOnly) seeMyPics(); return render(); }
    if (t.dataset?.mypic !== undefined && d?.me?.pics?.[Number(t.dataset.mypic)]) { const x = d.me.pics[Number(t.dataset.mypic)]; x.look = String(t.value).trim().slice(0, 200); x.lookEn = ''; save(); toEn(x.look).then((en) => { x.lookEn = en; save(); }); return; }
    if (t.dataset?.lib) { const x = lib().pics.find((y) => y.id === t.dataset.lib); if (x) { x.look = String(t.value).trim().slice(0, 200); x.lookEn = ''; saveCfg(); mergeLib(); toEn(x.look).then((en) => { x.lookEn = en; saveCfg(); mergeLib(); }); } return; }
    if (t.dataset?.cfg === 'clock' && t.value === 'app' && d) d.clock = Math.max(d.clock ?? 0, Date.now());
    if (t.dataset?.cfg) { const k = t.dataset.cfg; if (k === 'place' || k === 'font' || k === 'fontName' || k === 'tr') setTimeout(render, 0); s[k] = k === 'alone' || k === 'block' || k === 'cmtOpen' || k === 'ping' || k === 'orient' || k === 'leave' || k === 'welcome' || k === 'useCard' || k === 'autopic' || k === 'nopicArt' || k === 'see' || k === 'crossed' || k === 'solo' ? t.value === '1' : k === 'eventAt' ? clamp(Number(t.value) || 50, 20, 100) : k === 'chatN' ? clamp(Math.round(Number(t.value)) || 0, 0, 50) : k === 'boardN' ? clamp(Math.round(Number(t.value)) || 6, 3, 15) : k === 'boardC' ? clamp(Math.round(Number(t.value)), 0, 15) || 0 : k === 'aloneDepth' ? clamp(Math.round(Number(t.value)), 0, 10) || 0 : k === 'heat' ? clamp(Math.round(Number(t.value)) || 0, 0, 10) : k === 'hotCut' ? clamp(Math.round(Number(t.value)) || 40, 5, 300) : k === 'prompt' && t.value.trim() === DEFAULT_PROMPT ? '' : t.value; if (k === 'heat') { const b = $('fate')?.querySelector('[data-heat]'); if (b) b.textContent = s.heat; } saveCfg(); if (k === 'hotCut') { const dd = data(false); if (dd) { bestUp(dd); save(); } setTimeout(render, 0); } if (k === 'aloneLv' || k === 'aloneDepth' || k === 'alone') setStory(); }
    else if (t.dataset?.my && d?.people?.[t.dataset.my]) { const p = d.people[t.dataset.my], v = clamp(Math.round(Number(t.value)) || 0, 0, 100); p.myD = (p.myD ?? 0) + v - (p.my ?? 50); if (!p.myD) delete p.myD; p.my = v; save(); setStory(); render(); }
    else if (t.dataset?.bible !== undefined && d) { const v = String(t.value).trim().slice(0, 60000); if (v) d.bible = v; else delete d.bible; save(); }
    else if (t.dataset?.pick === 'send-char' && t.value !== '') return sendChar(t.value);
    else if (t.name === 'pic' && t.files?.[0]) { const l = t.closest('.ft-pic')?.querySelector('span'); if (l) l.textContent = `📷 ${t.files[0].name}`; }
    else if (t.dataset?.me && d) { const k = t.dataset.me; d.me[k] = String(t.value).slice(0, k === 'more' ? 1000 : 200); if (k !== 'name' && k !== 'area') delete d.me.auto; save(); if (k === 'name') setStory(); if (k === 'more' || k === 'area' || k === 'job' || k === 'bio') { const v = d.me[k]; d.me[`${k}En`] = ''; toEn(v).then((en) => { if (d.me[k] === v) { d.me[`${k}En`] = en || ''; save(); } }); } }
    else if (t.dataset?.cat && d) { const x = cats(d).find((y) => y.id === t.dataset.cat); if (x) { x.mine = String(t.value).trim().slice(0, 60); x.mineEn = ''; save(); toEn(x.mine).then((en) => { x.mineEn = en || x.mine; save(); setStory(); }); } }
    else if (t.dataset?.want && d) { const v = d.want.cond = String(t.value).slice(0, 300); d.want.condEn = ''; save(); toEn(v).then((en) => { if (d.want.cond === v) { d.want.condEn = en || ''; save(); } }); }
    else if (t.dataset?.mybook !== undefined) { ui.myBook = t.value; return; }
    else if (t.dataset?.ref) { ui.ref = { ...(ui.ref ?? {}), [t.dataset.ref]: t.value }; return; }
    else if (t.dataset?.pick === 'char' && d && t.value !== '') {
        const c = ctx(), ch = c.characters?.[Number(t.value)]; if (!ch) return;
        refText().then((ref) => { d.mine.push({ name: ch.name, desc: cut(`${ch.description ?? ''} ${ch.personality ?? ''}`, 2000), avatar: ch.avatar ? (c.getThumbnailUrl?.('avatar', ch.avatar) ?? '') : '', ...(ref ? { ref } : {}) }); save(); makeOwn(`m:${d.mine.length - 1}`); });
    }
}
function onSubmit(e) {
    e.preventDefault(); const f = e.target, act = f.dataset.act, d = data(); if (!d) return;
    if (act === 'mine-add') return addMine(f);
    if (act === 'cedit-save') return cardSave(f);
    if (act === 'date-send') return sendDate(f.elements.when.value, f.elements.where.value);
    if (act === 'zap-send') { const t = f.querySelector('input').value.trim(); ui.zap = false; return (t ? mine(t) : Promise.resolve(null)).then((m) => swipe(true, true, m)); }
    if (act === 'review-save') return review(ui.who, f.elements.t.value);
    if (act === 'date-fix-save') return dateFix(ui.who, f.elements.when.value, f.elements.where.value);
    if (act === 'judge-set') return judgeSet(f);
    if (act === 'b-comment') {
        const i2 = f.querySelector('input'), p = d.board.find((x) => x.id === ui.post), t = i2.value.trim(), img = ui.cPic || '', look = String(ui.cLook ?? '').trim().slice(0, 300), hasPh = !!(img || (ui.cPh && look));
        if (!p || (!t && !hasPh)) return; if (!ui.cpub && !handleSet(d)) { ui.post = ''; ui.idEdit = true; render(); return toast('🪪 게시판 아이디를 먼저 정해 주세요'); } if (busy(`c:${p.id}`)) return toast('답글을 기다리는 중이에요'); if (img && busy('see')) return toast('사진을 보는 중이에요. 잠깐만요');
        i2.value = '';
        const tg = reTarget(p), to = tg ? tg.ci : null, at = tg && String(ui.reTo).includes(':') ? whoOf(tg.x, d) : ''; ui.reTo = null; ui.cPic = ''; ui.cLook = ''; ui.cPh = false;
        (async () => {
            let seenC = '';
            if (img) { const sj = begin('see'); render(); seenC = await seeNow(img) || (look ? '' : 'a photo (what it shows was not described)'); done('see', sj); }
            const m = t ? await mine(t) : { t: '' }, capEn = hasPh && look ? (trOn() ? await tr(look, 'en') : '') || await toEn(look) || look : '', lookEn = img ? photoEn(seenC, capEn) : capEn;
            if (hasPh && !lookEn && !t) { render(); return toast('어떤 사진인지 한 줄 적어 주세요'); }
            const c = { who: ui.cpub ? myName() : myHandle(d), me: true, ...(at ? { to: at } : {}), ...(ui.cpub ? { pub: true } : {}), sex: mySex(d), t: m.t, ...(m.v ? { v: m.v } : {}), ...(hasPh ? { look, lookEn: lookEn || 'a photo', ...(img ? { img } : {}) } : {}) };
            let ci = to; if (to == null) { p.comments.push(c); ci = p.comments.length - 1; } else (p.comments[to].re ??= []).push(c); p.act = now(d); save(); render(); boardTalk(p.id, ci);
        })();
        return;
    }
    const i = f.querySelector('input:not([type="file"])'); if (!i) return;
    const bk = ui.view === 'surf' ? 'surf' : ui.note;
    if (act === 'post' ? busy('post') : ui.view === 'talk' ? busy(ui.who) : (ui.view === 'surf' || ui.view === 'note') && (busy(blindJob(bk)) || busy(`u:${bk}`))) return toast(act === 'post' ? '반응을 기다리는 중이에요' : '답장을 기다리는 중이에요');
    if (busy('see') && (act === 'post' || ui.view === 'talk')) return toast('사진을 보는 중이에요. 잠깐만요');
    const v = i.value; i.value = '';
    if (act === 'post') post(v, !!ui.pub); else send(v);
}
// 🧸 my own character: a name, a few words, and a picture if I have one; he turns up as a card some day
async function addMine(f) {
    const d = data(), name = f.elements.name.value.trim(), desc = f.elements.desc.value.trim(), file = f.elements.pic?.files?.[0];
    if (!d || busy('mine')) return; if (!name || !desc) return toast('이름과 설명을 적어 주세요');
    let avatar = '', look = '';
    if (file) {
        const job = begin('mine'); render();
        try { avatar = await upPic(file); } catch (e) { toast(`사진을 못 올렸어요: ${e?.message ?? e}`); }
        if (avatar) look = await see(avatar);
        done('mine', job); if (!avatar) return render();
    }
    const ref = await refText(), descEn = /[가-힣]/.test(desc) ? await toEn(desc.slice(0, 2000)) : '';
    d.mine.push({ name: name.slice(0, 24), desc: desc.slice(0, 2000), ...(descEn ? { descEn } : {}), avatar, ...(look ? { look } : {}), ...(ref ? { ref } : {}) }); save(); makeOwn(`m:${d.mine.length - 1}`);
}
// a picture as a small data URL: the longest side at most `side`, webp (jpeg where the browser cannot make webp), phone photos the right way up
async function smallPic(src, side = 768, q = 0.72, type = 'image/webp') {
    let img; try { img = await createImageBitmap(src, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('이 사진 형식은 못 읽어요 (jpg · png · webp로 올려 주세요)'); }
    const k = Math.min(1, side / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); img.close?.();
    let url = cv.toDataURL(type, q); if (!url.startsWith(`data:${type}`)) url = cv.toDataURL('image/jpeg', q);
    return url;
}
// the picture is shrunk to a light webp and kept in SillyTavern's own image folder, so the chat stays small
async function upPic(file, tag = 'mine') {
    const url = await smallPic(file), format = url.startsWith('data:image/webp') ? 'webp' : 'jpg';
    const r = await fetch('/api/images/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ image: url.split(',')[1], format, ch_name: 'fate', filename: `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}` }) });
    if (!r.ok) throw new Error(`${r.status}`);
    const path = String((await r.json())?.path ?? '').replace(/\\/g, '/').replace(/^\/+/, ''); if (!path) throw new Error('경로 없음');
    return `/${path}`;
}
// a character card goes up untouched, so the whole sheet inside the picture is still there to read later
async function upRaw(file, tag) {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(file); });
    const r = await fetch('/api/images/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ image: url.split(',')[1], format: 'png', ch_name: 'fate', filename: `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}` }) });
    if (!r.ok) throw new Error(`${r.status}`);
    const path = String((await r.json())?.path ?? '').replace(/\\/g, '/').replace(/^\/+/, ''); if (!path) throw new Error('경로 없음');
    return `/${path}`;
}
// 🎁 many files at once: a PNG character card becomes that man, any other picture waits for a man to fit it
async function addLib(files) {
    if (busy('lib')) return; const job = begin('lib'); render(); const l = lib(); let nb = 0, np = 0, bad = 0;
    for (const file of [...files].slice(0, 30)) {
        try {
            let card = null;
            if (/png/i.test(file.type)) { const u = URL.createObjectURL(file); card = await readCard(u); URL.revokeObjectURL(u); }
            const img = card?.name ? await upRaw(file, 'lib') : await upPic(file, 'lib'), id = `l${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
            if (card?.name) { l.bots.push({ id, img, ...cardNote(card), name: cut(card.name, 24) }); nb++; } else { l.pics.push({ id, img, look: '' }); np++; }
        } catch (e) { bad++; }
    }
    done('lib', job); saveCfg(); mergeLib(); render();
    if (nb === 1 && np === 0) { makeOwn(`l:${l.bots.at(-1).id}`); return; }
    toast([nb ? `봇카드 ${nb}개` : '', np ? `그림 ${np}장` : ''].filter(Boolean).join(', ') + (nb || np ? '을 넣었어요' : '') + (bad ? ` (${bad}개는 못 올렸어요)` : ''));
}
// 📷 my own profile photos: two at most, each with a line the men read
async function addMyPic(file) {
    const d = data(); if (!d || busy('mypic')) return; const job = begin('mypic'); render();
    try {
        const img = await upPic(file, 'me'); d.me.pics ??= []; delete d.me.auto; if (d.me.pics.length >= MY_PICS) throw new Error(`${MY_PICS}장까지예요`);
        const look = String(ui.mpLook ?? '').trim().slice(0, 200), x = { img, look, lookEn: '' }; d.me.pics.push(x); ui.mpAdd = false; ui.mpLook = ''; ui.mpDraw = false; save();
        const cid = here(); if (!d.me.txtOnly) see(img).then((v) => { if (v && here() === cid) { x.seen = v; save(); } }); if (look) toEn(look).then((en) => { x.lookEn = en; save(); });
    } catch (e) { toast(`사진을 못 올렸어요: ${e?.message ?? e}`); }
    done('mypic', job); render();
}
// swiping the top card with a finger or the mouse does the same as the two buttons
let drag = null, swiped = 0;
const seenPics = new Set();
function mount() {
    if ($('fate')) return;
    const box = document.createElement('aside'); box.id = 'fate'; document.body.appendChild(box);
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (ui.open && cfg().place === 'wide') render(); }, 150); });
    box.addEventListener('click', onClick); box.addEventListener('change', onChange); box.addEventListener('submit', onSubmit);
    // 🚫 right-click a donated picture on a card or profile: it never turns up again (the usual menu stays for anything else)
    box.addEventListener('contextmenu', (e) => {
        const img = e.target.closest?.('img'), d = data(false); if (!img || !d) return;
        const base = (u) => String(u ?? '').replace(/_(smile|shy|angry)(\.\w+)$/, '$2'), src = base(img.getAttribute('src'));
        const c = [...d.deck, ...(d.passed ?? []), ...Object.values(d.people)].find((x) => x.img && base(x.img) === src); if (!c || !banPicOf(c)) return;
        e.preventDefault(); if (sure('이 그림을 다시 안 뜨게 할까요? 이 사람에게는 다른 그림이 붙어요. 설정 맨 아래에서 풀 수 있어요')) { banPic(c.id); render(); }
    });
    let more = 0; box.addEventListener('scroll', (e) => { const el = e.target; if (!el.classList?.contains('ft-body') || ui.view !== 'board' || ui.post || ui.bc || Date.now() - more < 400) return; if (el.scrollHeight - el.scrollTop - el.clientHeight < 300 && box.querySelector('.ft-bmore')) { more = Date.now(); ui.bLim = (ui.bLim ?? 15) + 15; render(); } }, true);
    // ♥ double-tap his bubble to heart it, the way messengers do; he sees it with my next text
    box.addEventListener('dblclick', (e) => {
        const cn = e.target.closest?.('[data-cnote]');
        if (cn && !e.target.closest('button, a, input')) { const d = data(false); try { getSelection()?.removeAllRanges(); } catch (x) { /* nothing selected */ } if (d) { ui.nBack = ui.post || ''; noteOpenC(d, cn.dataset.cnote); render(); } return; }
        const el = e.target.closest?.('[data-rx]'); if (!el || e.target.closest('button, a, input')) return;
        const d = data(false), list = ui.view === 'talk' ? d?.people?.[ui.who]?.msgs : ui.view === 'note' ? d?.notes?.[ui.note]?.msgs : ui.view === 'surf' ? d?.surf?.msgs : null, m = list?.[Number(el.dataset.rx)];
        if (!m || m.me || m.sys) return;
        if (m.react) delete m.react; else m.react = '♥';
        try { getSelection()?.removeAllRanges(); } catch (x) { /* nothing selected */ }
        save(); render();
    });
    box.addEventListener('input', (e) => {
        if (e.target.closest?.('form[data-act="send"]')) holdBump(holdKey());
        if (e.target.dataset?.cfg === 'heat') { const b = box.querySelector('[data-heat]'); if (b) b.textContent = e.target.value; }
        if (e.target.dataset?.cfg === 'hotCut') { const b = box.querySelector('[data-hotv]'); if (b) b.textContent = `${e.target.value}점`; }
        if (e.target.dataset?.blook !== undefined) ui.bLook = e.target.value;
        if (e.target.dataset?.bct !== undefined) ui.bcT = e.target.value;
        if (e.target.dataset?.bctitle !== undefined) ui.bcTitle = e.target.value;
        if (e.target.dataset?.bcpoll !== undefined && ui.bcPoll) ui.bcPoll[Number(e.target.dataset.bcpoll)] = e.target.value;
        if (e.target.dataset?.clook !== undefined) ui.cLook = e.target.value;
        if (e.target.dataset?.mpnew !== undefined) ui.mpLook = e.target.value;
        if (e.target.dataset?.my) box.querySelectorAll('[data-myv]').forEach((b) => { b.textContent = e.target.value; });
    });
    // Esc closes the open sheet first, then the window
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !ui.open) return;
        const inside = !!e.target.closest?.('#fate'); if (!inside && e.target.matches?.('input, textarea, select, [contenteditable="true"]')) return;
        if (ui.menu || ui.plus || ui.attach || ui.mOpen || ui.myOpen) { ui.menu = ui.plus = ui.mOpen = ui.myOpen = false; ui.attach = ''; } else ui.open = false;
        e.stopPropagation(); render();
    });
    box.addEventListener('pointerdown', (e) => { const c = e.target.closest?.('.ft-card'); if (c) drag = { c, x: e.clientX, dx: 0 }; });
    // ⌨️ ← pass, → like on the card deck, the way dating sites work on a computer; only while Fling is what I last clicked,
    // and caught before SillyTavern's own arrow keys (which swipe the story's last message) can see it
    let flingFocus = false;
    document.addEventListener('pointerdown', (e) => { flingFocus = !!e.target?.closest?.('#fate'); }, true);
    window.addEventListener('keydown', (e) => {
        if (!ui.open || !flingFocus || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.target?.matches?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        if (ui.zap || ui.cedit || ui.inote || drag || !$('fate')?.querySelector('.ft-v-meet > .ft-deck .ft-card')) return;
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) swipe(e.key === 'ArrowRight');
    }, true);
    document.addEventListener('pointermove', (e) => { if (!drag) return; drag.dx = e.clientX - drag.x; drag.c.style.transition = 'none'; drag.c.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 18}deg)`; drag.c.dataset.lean = drag.dx > 40 ? 'yes' : drag.dx < -40 ? 'no' : ''; });
    const end = () => { if (!drag) return; const { c, dx } = drag; drag = null; if (Math.abs(dx) > 8) swiped = Date.now(); if (Math.abs(dx) > 90 && c.isConnected) return swipe(dx > 0); c.style.transition = ''; c.style.transform = ''; c.dataset.lean = ''; };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    const menu = $('extensionsMenu');
    if (menu && !$('fate-open')) { menu.insertAdjacentHTML('beforeend', '<div id="fate-open" class="list-group-item flex-container flexGap5 interactable" tabindex="0"><div class="fa-solid fa-heart extensionsMenuExtensionButton"></div><span>플링</span></div>'); $('fate-open').addEventListener('click', () => toggle(true)); }
}
function seeMyPics() {
    const d = data(false); if (!d || d.me?.txtOnly || !seeOn() || !seeReady()) return; const cid = here();
    for (const x of d.me?.pics ?? []) if (x.img && !x.seen) see(x.img).then((v) => { if (v && here() === cid) { x.seen = v; save(); } });
}
function toggle(on = !ui.open) { ui.open = on; render(); if (on) quickMissing(); if (on) seeMyPics(); if (on && ui.view === 'meet') { const d = data(false); if (d?.judge && d.midDay !== dayOf(d)) later0(midCard); } if (on) mend().then((c) => c && render()).then(koCatchUp).then((c) => c && render()).catch(() => {}); }

(function init() {
    const { eventSource, event_types } = ctx();
    eventSource.on(event_types.APP_READY, () => {
        mount(); setStory(); badge(); ready = loadPack(); ready.then(() => packReady()).catch(() => { /* read again when needed */ }); try { localStorage.removeItem('fate_pack3'); localStorage.removeItem('fate_pack4'); localStorage.removeItem('fate_pack5'); } catch (e) { /* no storage */ }
        try { const { SlashCommandParser, SlashCommand } = ctx(); for (const name of ['fling', 'fate']) SlashCommandParser.addCommandObject(SlashCommand.fromProps({ name, callback: () => { toggle(); return ''; }, helpString: '플링(소개팅 앱)을 열거나 닫아요.' })); } catch (e) { /* no slash commands */ }
    });
    eventSource.on(event_types.CHAT_CHANGED, () => { ui.bc = false; ui.bmenu = ''; ui.idEdit = false; ui.bcRef = null; ui.bcAsk = null; ui.bcT = ''; ui.bcTitle = ''; ui.bcTag = ''; ui.bcPoll = null; ui.bcTea = null; ui.bLim = 15; ui.bY = 0; ui.see19 = []; ui.cPh = false; ui.cPic = ''; ui.cLook = ''; ui.nsel = null; ui.note = ''; ui.post = ''; ui.reTo = null; ui.quote = ''; ui.who = ''; ui.prof = false; ui.album = false; ui.attPic = ''; ui.menu = ui.plus = ui.mOpen = ui.myOpen = false; ui.attach = ''; ui.match = ''; ui.edit = ''; ui.cedit = ''; ui.del = null; jobs.clear(); setStory(); clearPeek(); render(); badge(); if (ui.open) mend().then((c) => c && render()).then(koCatchUp).then((c) => c && render()).catch(() => {}); });
    eventSource.on(event_types.GENERATION_STARTED, onGenStart);
    eventSource.on(event_types.GENERATION_STOPPED, clearPeek);
    eventSource.on(event_types.MESSAGE_RECEIVED, onStoryReply);
}());
