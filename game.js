'use strict';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const props = document.querySelector('#props');
const archive = document.querySelector('#archive');
const count = document.querySelector('#count');
const status = document.querySelector('#status');
const caption = document.querySelector('#caption');
const backButton = document.querySelector('#back');
const hintButton = document.querySelector('#hint');
const soundButton = document.querySelector('#sound');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const ink = '#242424';
const cream = '#272727';
const coral = '#a4a4a4';
const mint = '#f7f7f7';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const scenes = [
  { id: 'magnet', prop: '자석', title: '철물의 행성', x: 170, y: 223, w: 62, h: 62, color: '#a6a6a6', duration: 5.3, beat: 2.9, setup: '이 정도 자력이면 나사만 쏙 빠지겠지.', ending: '나사 37개와 노트북 1대가 궤도에 진입했다.' },
  { id: 'copier', prop: '복사기', title: '양면 인쇄', x: 68, y: 322, w: 145, h: 85, color: '#b9b9b9', duration: 6.1, beat: 3.2, setup: '화면이 먹통이면 종이로 뽑아 보자.', ending: '용지함에서 오류까지 양면으로 나왔다.' },
  { id: 'fan', prop: '선풍기', title: '수리실 기상특보', x: 750, y: 290, w: 110, h: 116, color: '#a6a6a6', duration: 5.5, beat: 3.1, setup: '냉각팬이 돌지 않으니 외부 냉각으로.', ending: '수리실에만 국지적으로 키보드가 내렸다.' },
  { id: 'plant', prop: '화분', title: '분갈이 오류', x: 879, y: 299, w: 79, h: 107, color: '#e4e4e4', duration: 5.9, beat: 3.3, setup: '어젯밤 자동 급수량이 두 배로 늘었다.', ending: '새싹이 처음으로 노트북을 수확했다.' },
  { id: 'drone', prop: '드론', title: '반품은 직배송', x: 746, y: 104, w: 156, h: 62, color: '#bcbcbc', duration: 5.9, beat: 3.4, setup: '반품 버튼 대신 반품 드론이 떴다.', ending: '천장도 배송 완료로 처리됐다.' },
  { id: 'tape', prop: '테이프 디스펜서', title: '포장 과잉', x: 620, y: 358, w: 64, h: 52, color: '#999999', duration: 5.5, beat: 3, setup: '일단 움직이는 부분을 전부 고정하자.', ending: '아무것도 움직이지 않는다. 테이프만 빼고.' },
  { id: 'microwave', prop: '전자레인지', title: '팝콘 업데이트', x: 45, y: 106, w: 112, h: 65, color: '#9e9e9e', duration: 6, beat: 3.3, setup: '딩 소리가 나면 업데이트가 끝나는 건가?', ending: '오류 메시지가 팝콘처럼 터져 나왔다.' },
  { id: 'projector', prop: '영사기', title: '블루스크린 상영회', x: 275, y: 96, w: 92, h: 60, color: '#bfbfbf', duration: 6.1, beat: 3.3, setup: '작은 오류를 아주 크게 틀어 봤다.', ending: '이번 상영작은 화면 밖에서도 멈추질 않는다.' },
];

const storageKey = 'late-repair-scenes-v2';
const found = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const scene of scenes) if (saved.includes(scene.id)) found.add(scene.id);
  }
} catch { /* Storage can be disabled in private or local-file sessions. */ }

let playback = null;
let pointed = null;
let focused = null;
let hints = false;
let sound = true;
let audio;
let returnFocus;

function box(x, y, w, h, fill, stroke = ink, radius = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function oval(x, y, rx, ry, fill, stroke = ink) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function path(points, fill, stroke = ink) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function label(text, x, y, size, color = cream, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px "Malgun Gothic", sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

const unit = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * unit(t);
const ease = (t) => 1 - (1 - unit(t)) ** 3;

function room(time) {
  box(0, 0, WIDTH, HEIGHT, '#ffffff', null, 0);
  box(0, 422, WIDTH, 168, '#f9f9f9', null, 0);
  path([[0, 423], [1000, 423]], null, '#aaaaaa');
  for (let x = 0; x <= 1000; x += 55) path([[500 + (x - 500) * .25, 424], [x, 590]], null, '#dedede');
  for (const y of [453, 495, 559]) path([[0, y], [1000, y]], null, '#dedede');

  box(390, 35, 302, 199, '#c4c4c4');
  box(401, 46, 280, 176, '#f8f8f8', '#777777');
  oval(624, 85, 20, 20, '#ffffff', null);
  oval(633, 79, 18, 18, '#f8f8f8', null);
  for (let i = 0; i < 22; i++) {
    const x = 414 + (i * 57) % 250;
    const y = 61 + (i * 23) % 91;
    box(x, y, 2, 2, '#bcbcbc', null);
  }
  for (let i = 0; i < 11; i++) {
    const x = 403 + i * 25;
    const y = 143 + (i * 17) % 54;
    box(x, y, 23, 221 - y, '#e7e7e7', null, 0);
    for (let j = 0; j < 4; j++) box(x + 7, y + 8 + j * 10, 4, 4, j % 2 ? '#fdfdfd' : '#f6f6f6', null, 0);
  }
  path([[542, 43], [542, 226]], null, '#c4c4c4');

  for (const [x, y, w] of [[29, 175, 356], [30, 288, 256], [722, 166, 241]]) {
    box(x, y, w, 13, '#ffffff');
    path([[x + 22, y + 13], [x + 22, y + 34], [x + 78, y + 13]], null, '#808080');
  }

  box(246, 212, 66, 74, '#e4e4e4');
  box(254, 221, 50, 51, '#ffffff', null);
  label('영업중', 278, 250, 13, ink, 'center');
  box(819, 192, 113, 66, '#ffffff', '#8b8b8b');
  label('수리 접수', 875, 219, 17, cream, 'center');
  label('자정까지', 875, 243, 12, '#666666', 'center');
  box(184, 124, 65, 47, '#f5f5f5');
  box(195, 136, 40, 8, '#ffffff', null);
  box(188, 117, 57, 8, '#f8f8f8');
  for (let i = 0; i < 5; i++) box(46 + i * 18, 240 - i % 3 * 8, 16, 45 + i % 3 * 8, ['#ffffff', '#f7f7f7', '#ededed'][i % 3]);

  oval(491, 497, 415, 51, '#f3f3f3', null);
  box(72, 397, 173, 113, '#ffffff', ink, 2);
  for (let i = 0; i < 3; i++) {
    box(84, 411 + 29 * i, 144, 24, '#fafafa');
    box(141, 418 + 29 * i, 30, 6, '#ebebeb');
  }
  box(731, 397, 237, 99, '#ffffff', ink, 2);
  box(746, 412, 206, 67, '#fafafa');
  box(835, 419, 27, 6, '#ededed');
  cat(278, 498, time);
}

function bench() {
  path([[327, 432], [316, 515], [332, 515], [355, 434]], '#ffffff');
  path([[671, 434], [689, 515], [707, 515], [699, 433]], '#ffffff');
  path([[335, 392], [681, 392], [713, 419], [306, 419]], '#ffffff');
  box(306, 419, 407, 18, '#f5f5f5');
  box(370, 410, 239, 4, '#dddddd', null);
}

function cat(x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 4;
  path([[21, 1], [35, 0], [42, -12], [39 + Math.sin(t * 3) * 5, -18]], null, '#656565');
  ctx.lineWidth = 2;
  oval(11, 4, 22, 13, '#ebebeb');
  path([[-27, -14], [-23, -32], [-9, -21], [4, -21], [16, -31], [18, -10]], '#f8f8f8');
  oval(-5, -13, 22, 15, '#f8f8f8');
  path([[-19, -13], [-15, -11], [-11, -13]], null);
  path([[0, -13], [4, -11], [8, -13]], null);
  ctx.restore();
}

function inkShape(commands, fill = null, stroke = ink) {
  const outline = new Path2D(commands);
  if (fill) { ctx.fillStyle = fill; ctx.fill(outline); }
  ctx.strokeStyle = stroke;
  ctx.stroke(outline);
}

const smooth = (t) => {
  const n = unit(t);
  return n * n * (3 - 2 * n);
};
const phase = (time, start, end) => smooth((time - start) / (end - start));

const headAtlas = new Image();
headAtlas.src = './character-heads.webp';
const handAtlas = new Image();
handAtlas.src = './character-hands.webp';
const neckAnchors = [
  [[173, 449], [209, 443], [209, 443], [206, 443]],
  [[226, 443], [226, 438], [217, 440], [222, 440]],
];

function drawHead(woman, frame, scale, weight = 1) {
  if (weight <= .001) return;
  const row = woman ? 1 : 0;
  const [x, y] = neckAnchors[row][frame];
  ctx.save();
  ctx.globalAlpha *= weight;
  ctx.drawImage(headAtlas, frame * 384, row * 512, 384, 512, -x * scale, -y * scale, 384 * scale, 512 * scale);
  ctx.restore();
}

function atlasHead(woman, frame, scale, alternate, blend = 0) {
  if (alternate === undefined || blend <= .001) {
    drawHead(woman, frame, scale);
  } else if (blend >= .999) {
    drawHead(woman, alternate, scale);
  } else {
    drawHead(woman, frame, scale, 1 - blend);
    drawHead(woman, alternate, scale, blend);
  }
}

function face(woman, expression, blink, gaze) {
  const { alarm = 0, smile = 0, kiss = 0, blush = 0 } = expression;
  ctx.lineWidth = 1.5;
  if (woman) {
    inkShape('M -19 -19 C -32 -10 -25 4 -30 24 Q -33 32 -35 35 C -23 39 -12 34 -6 27 Q 11 31 17 21 L 18 -14 Z', '#dedede');
  }
  inkShape('M -16 5 L -16 24 Q -9 29 3 25 L 2 11 Z', '#fff');
  inkShape(woman
    ? 'M -18 -17 C -8 -28 11 -23 15 -12 L 16 -4 Q 16 -1 20 2 Q 21 4 16 5 L 16 8 Q 18 10 16 12 Q 15 19 9 19 Q 0 18 -10 12 L -19 4 Z'
    : 'M -19 -18 Q -6 -27 12 -19 L 17 -9 L 18 -5 L 23 1 Q 24 4 18 5 L 18 9 L 17 14 Q 15 22 6 22 L -8 17 L -18 7 Z', '#fff');
  if (woman) {
    inkShape('M -24 16 C -26 6 -28 -7 -24 -18 Q -18 -29 -6 -29 Q 10 -29 15 -17 Q 17 -13 15 -9 C 10 -12 6 -16 3 -21 Q -4 -11 -16 -8 Q -23 -1 -18 7 L -20 20 Z', '#e6e6e6');
    inkShape('M -21 -10 Q -13 -19 0 -24 M -27 22 Q -24 14 -23 8 M -25 30 q 8 -5 9 -10', null, '#747474');
    oval(-15, 6, 2.3, 3.1, '#fff');
  } else {
    inkShape('M -19 6 L -22 2 L -24 -10 Q -26 -22 -16 -24 Q -9 -28 4 -25 Q 12 -23 15 -28 Q 20 -25 19 -19 Q 17 -13 12 -13 Q 0 -18 -9 -13 L -13 -5 L -15 4 Z', '#d8d8d8');
    inkShape('M -19 -13 q 7 -8 21 -8 M -23 -10 q 2 -9 8 -11', null, '#707070');
    inkShape('M -13 1 Q -20 -3 -19 4 Q -17 8 -13 7 M -17 3 l 2 2');
    inkShape('M 0 16 l 1 2 m 3 -1 l 1 2 m 3 -1 l 1 1', null, '#909090');
  }
  ctx.lineWidth = woman ? 1.35 : 1.6;
  const browY = -9 - alarm * 5;
  inkShape('M 3 ' + browY + ' q 5 -2 10 0');
  const eyelid = Math.max(blink, kiss, smile * .47);
  if (eyelid > .91) {
    inkShape('M 4 -5 q 5 3 9 0');
  } else {
    inkShape('M 4 -5 q 5 ' + (-4 - alarm * 3) + ' 10 0 q -4 ' + (3 * (1 - eyelid) + 1) + ' -10 0', '#fff');
    oval(9 + gaze * 2, -5, 1.35, (1 - eyelid) * (2 + alarm), ink, null);
    if (woman) inkShape('M 12 -6 l 3 -2');
  }
  const smileY = 10 - smile * 2;
  if (kiss > .56 && woman) {
    inkShape('M 12 9 Q 15 8 17 9 Q 18 10 16 11 L 13 11');
  } else if (alarm > .54) {
    oval(13, 11, 2.9, 1.2 + alarm * 1.9, '#dedede');
  } else {
    inkShape('M 8 ' + (smileY - smile * 2) + ' Q 12 ' + (11 + smile * 2) + ' 16 ' + smileY);
  }
  if (blush > .04) {
    ctx.save();
    ctx.globalAlpha *= blush;
    inkShape('M 1 3 l -2 3 m 5 -3 l -2 4 m 5 -3 l -2 4', null, '#757575');
    ctx.restore();
  }
}

function jacket(woman) {
  const white = '#fff';
  ctx.lineWidth = 1.7;
  if (woman) {
    inkShape('M -17 -92 Q -19 -74 -26 -57 L 14 -54 Q 16 -65 12 -85 L 14 -119 Q 14 -137 4 -141 L -19 -140 Q -30 -138 -29 -125 L -21 -104 Z', white);
    inkShape('M -18 -138 L -7 -121 L -9 -113 L 3 -98 L 6 -136 M -4 -136 L -6 -126 L 5 -114 M -20 -105 Q -12 -101 -5 -102 M -23 -79 Q -7 -76 11 -80 M -5 -80 L -6 -57');
    box(-9, -82, 8, 6, '#fafafa');
    oval(3, -104, 1.3, 1.3, ink, null);
  } else {
    inkShape('M -23 -147 Q -39 -144 -39 -128 L -33 -100 L -29 -82 Q -15 -74 24 -77 L 26 -102 L 27 -127 Q 26 -140 10 -144 Z', white);
    inkShape('M -17 -143 L -24 -129 L -15 -124 L -17 -118 L -4 -101 M 5 -143 L 16 -131 L 11 -125 L 14 -118 L 3 -104 M -28 -104 l 13 2 M 9 -89 l 12 1');
    inkShape('M -12 -137 L -6 -129 L 0 -133 L 3 -125 L -1 -122 L 3 -104 L -3 -98 L -8 -105 L -6 -122 L -10 -127 Z', '#dedede');
  }
}

function palm(x, y, angle, curl = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineWidth = 1.15;
  inkShape('M -5 -4 Q 0 -6 4 -5 L 9 ' + (-4 + curl * 3) + ' Q 12 -2 10 0 Q 13 2 10 4 Q 8 6 4 5 L -4 4 Q -7 3 -5 -4 Z', '#fff');
  inkShape('M 1 -4 Q 4 -2 6 -1 M 5 2 Q 8 1 10 0 M 6 4 L 9 3', null, '#777');
  ctx.restore();
}

function sleeve(shoulderX, shoulderY, wristX, wristY, bend, shade = '#fff') {
  const elbowX = (shoulderX + wristX) / 2 - 8;
  const elbowY = (shoulderY + wristY) / 2 + bend;
  const d = 'M ' + shoulderX + ' ' + shoulderY + ' Q ' + elbowX + ' ' + elbowY + ' ' + wristX + ' ' + wristY;
  ctx.lineWidth = 14;
  inkShape(d, null, ink);
  ctx.lineWidth = 10.7;
  inkShape(d, null, shade);
}

function person(x, y, time, woman, pose = {}) {
  const { alarm = 0, smile = 0, blush = 0, kiss = 0, hand, walk = 0, lean = 0, tilt = 0, gaze = .6, headOffset = 0 } = pose;
  const direction = woman ? -1 : 1;
  const bob = reducedMotion.matches ? 0 : Math.sin(time * 2.2) * 1.1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.lineWidth = 1.5;
  oval(0, 3, 27, 4, '#f4f4f4', null);
  for (const side of [-1, 1]) {
    const hip = side * (woman ? 7 : 11);
    const shoe = hip + side * (walk + 3);
    const cuff = (side < 0 ? -2 : 0) - Math.max(0, side * walk) * .66;
    const width = woman ? 5 : 10;
    inkShape('M ' + (hip - width) + ' -84 Q ' + (hip - width) + ' -53 ' + (shoe - width) + ' ' + (-9 + cuff) + ' L ' + (shoe + width) + ' ' + (-8 + cuff) + ' Q ' + (hip + width + 2) + ' -53 ' + (hip + width) + ' -84 Z', side < 0 ? '#f1f1f1' : '#fff');
    inkShape('M ' + (shoe - width) + ' ' + (-9 + cuff) + ' q -3 7 -1 9 q 14 3 24 -1 q 3 -4 -10 -6 l -3 -2 Z', '#e9e9e9');
    inkShape('M ' + (hip + 1) + ' -55 L ' + shoe + ' -17', null, '#8a8a8a');
  }

  ctx.translate(0, bob - Math.min(3, Math.abs(walk) * .18));
  ctx.translate(0, -86);
  ctx.rotate(tilt * .32);
  ctx.translate(0, 86);
  sleeve(-16, woman ? -128 : -134, -29 - walk * .2, -76 - alarm * 13, 8, '#f3f3f3');
  if (headAtlas.naturalWidth) {
    ctx.save();
    ctx.translate(lean * direction, (woman ? -137 : -143) + headOffset);
    ctx.rotate(tilt * direction);
    ctx.scale(direction, 1);
    const reaction = alarm > smile ? (woman ? 1 : 2) : 3;
    atlasHead(woman, 0, .126, reaction, Math.max(alarm, smile));
    ctx.restore();
  }
  jacket(woman);
  const wristX = hand ? (hand.x - x) * direction : 20 + walk * .6 + alarm * 17;
  const wristY = hand ? hand.y - y - bob : -83 - alarm * 48;
  sleeve(9, woman ? -125 : -132, wristX, wristY, 12 - alarm * 8);
  palm(wristX, wristY, hand ? hand.angle * direction : -.25 - alarm * .8, hand?.curl ?? 0);

  if (headAtlas.naturalWidth) { ctx.restore(); return; }
  ctx.translate(lean, (woman ? -158 : -169) + headOffset);
  ctx.rotate(tilt);
  const blink = reducedMotion.matches ? 0 : Math.max(0, 1 - Math.abs((time + (woman ? .7 : 0)) % 4.1 - .14) / .11);
  face(woman, { alarm, smile, blush, kiss }, blink, gaze);
  ctx.restore();
}

const reactions = {
  magnet: { moment: 'highfive', line: '둘은 손뼉을 마주쳤다. 오늘 일은 이걸로 끝!' },
  copier: { moment: 'photo', line: '빈 종이 한 장을 펴고, 둘만의 기념사진을 남겼다.' },
  fan: { moment: 'laugh', line: '둘은 한동안 웃었다. 퇴근길은 같이 걷기로 했다.' },
  plant: { moment: 'flower', line: '그가 내민 꽃을 받아 든 그녀가 먼저 저녁을 청했다.' },
  drone: { moment: 'coffee', line: '노트북 대신 두 잔의 커피가 도착했다. “잠깐 쉬다 가요.”' },
  tape: { moment: 'hands', line: '테이프가 풀린 뒤에도 둘은 손을 놓지 않았다.' },
  microwave: { moment: 'popcorn', line: '수리실은 잠시 둘만의 심야 영화관이 됐다.' },
  projector: { moment: 'cheek', line: '불이 꺼지기 직전, 그녀가 그의 볼에 살짝 입을 맞췄다.' },
};
const reactionSeconds = 3.85;

function frontFace({ alarm, smile, blush, gaze }) {
  ctx.lineWidth = 1.55;
  inkShape('M -11 12 L -11 25 Q 0 29 12 22 L 11 12 Z', '#fff');
  inkShape('M -19 -14 Q -11 -24 8 -21 Q 21 -17 21 -6 L 20 3 Q 20 12 12 17 Q 2 24 -9 18 Q -17 14 -19 4 Z', '#fff');
  inkShape('M -19 4 Q -24 -3 -24 -13 Q -27 -25 -15 -27 Q -6 -28 6 -24 Q 14 -21 19 -27 Q 26 -19 19 -14 Q 14 -10 6 -14 Q -4 -18 -13 -11 L -16 -1 Z', '#d8d8d8');
  inkShape('M -21 -12 Q -19 -23 -7 -23 M -12 -19 Q -4 -22 7 -18', null, '#767676');
  inkShape('M -17 1 Q -23 -2 -21 4 Q -20 8 -17 8 M -19 3 l 1 2');
  inkShape('M -11 ' + (-10 - alarm * 3) + ' q 4 -2 8 0 M 3 ' + (-10 - alarm * 3) + ' q 4 -2 8 1');
  for (const x of [-7, 7]) {
    inkShape('M ' + (x - 4) + ' -6 q 4 ' + (-4 - alarm * 3) + ' 8 0 q -4 4 -8 0', '#fff');
    oval(x + gaze * 1.1, -6, 1.25, 1.6 + alarm, ink, null);
  }
  inkShape('M 0 -5 L -2 3 Q 0 5 3 4 M -6 16 l 1 2 m 4 -2 l 1 2 m 4 -2 l 1 1');
  if (alarm > .55) oval(-1, 10, 2.7, 2.1, '#eee');
  else inkShape('M -5 ' + (11 - smile * 2) + ' Q 0 ' + (11 + smile * 2) + ' 6 ' + (11 - smile * 2));
  if (blush > .04) {
    ctx.save();
    ctx.globalAlpha *= blush;
    inkShape('M 11 3 l -2 4 m 5 -4 l -2 5 m 5 -5 l -2 4 M -13 3 l -2 4 m 5 -3 l -2 4', null, '#777');
    ctx.restore();
  }
}

function bust(x, y, woman, pose) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(woman ? -2.75 : 2.75, 2.75);
  ctx.rotate(pose.bodyTilt);
  ctx.translate(0, woman ? 158 : 169);
  jacket(woman);
  ctx.translate(pose.lean, (woman ? -158 : -169) + pose.headOffset);
  ctx.rotate(pose.tilt);
  if (woman) face(true, pose, pose.blink, pose.gaze);
  else frontFace(pose);
  ctx.restore();
}

function portrait(x, y, woman, time, pose) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pose.bodyTilt);
  ctx.save();
  ctx.translate(pose.lean, pose.headOffset);
  ctx.rotate(pose.tilt);
  const expression = woman ? (time < 2.65 ? 1 : 2) : (time < 2.85 ? 1 : 2);
  const blend = woman ? (time < 2.65 ? phase(time, 1.98, 2.16) : phase(time, 2.65, 2.94))
    : (time < 2.85 ? phase(time, 2.25, 2.43) : phase(time, 2.85, 3.16));
  atlasHead(woman, expression, .4, expression + 1, blend);
  ctx.restore();
  ctx.scale(woman ? -3.12 : 3.12, 3.12);
  ctx.translate(0, woman ? 137 : 143);
  jacket(woman);
  ctx.restore();
}

function illustratedHands(time) {
  const offered = phase(time, .52, 1.56);
  const reaches = phase(time, 1.32, 2.23);
  const clasp = phase(time, 2.22, 2.46);
  const settle = phase(time, 2.48, 3.27);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const opacity = ctx.globalAlpha;
  if (clasp < .999) {
    ctx.globalAlpha = opacity * (1 - clasp);
    ctx.save();
    ctx.translate(mix(-230, 171, offered), mix(255, 228, offered));
    ctx.rotate(.085 * (1 - offered));
    ctx.drawImage(handAtlas, 0, 0, 677, 390, 0, 0, 353, 204);
    ctx.restore();
    ctx.save();
    ctx.translate(mix(913, 483, reaches), mix(210, 226, reaches));
    ctx.rotate(-.075 * (1 - reaches));
    ctx.drawImage(handAtlas, 729, 0, 651, 390, 0, 0, 343, 206);
    ctx.restore();
  }
  if (clasp > .001) {
    ctx.globalAlpha = opacity * clasp;
    ctx.translate(218, 192 + settle * 12);
    ctx.rotate(settle * .026);
    ctx.drawImage(handAtlas, 1426, 0, 746, 390, 0, 0, 565, 295);
  }
  ctx.restore();
}

function closeup(moment, elapsed) {
  const still = reducedMotion.matches;
  const enter = still ? 1 : phase(elapsed, .25, .72);
  const time = still ? (moment === 'hands' ? 3.4 : 2.42) : elapsed;
  ctx.save();
  ctx.globalAlpha = enter;
  ctx.lineWidth = 2;
  box(86, 91, 828, 407, '#fff', ink, 0);
  ctx.beginPath();
  ctx.rect(88, 93, 824, 403);
  ctx.clip();

  if (moment === 'hands' && handAtlas.naturalWidth) {
    illustratedHands(time);
  } else if (moment === 'hands') {
    const offer = phase(time, .71, 1.55);
    const answer = phase(time, 1.19, 2.31);
    const close = phase(time, 2.15, 2.63);
    const settle = phase(time, 2.62, 3.3);
    ctx.translate(499, 304 + settle * 19);
    ctx.scale(2.7, 2.7);

    const left = { x: mix(-90, -7, offer), y: mix(29, 0, offer) };
    const right = { x: mix(92, 10, answer) - close * 3, y: mix(32, 1, answer) };
    ctx.save();
    ctx.translate(left.x, left.y);
    ctx.rotate(mix(.25, -.11, offer));
    ctx.lineWidth = 1.45;
    inkShape('M -132 27 L -49 -9 Q -28 -12 -9 -7 L -2 -5 L 0 7 L -13 12 L -46 16 L -121 56 Z', '#f8f8f8');
    inkShape('M -38 -7 Q -32 5 -25 12 M -13 -8 L -10 11 M -16 -2 l 2 8');
    inkShape('M -9 -6 Q -2 -7 4 -10 Q 10 -12 13 -9 Q 14 -6 10 -5 L 4 -3 Q 13 -5 20 -2 Q 24 0 21 3 Q 21 7 17 8 Q 11 11 1 10 L -9 8 Z', '#fff');
    inkShape('M 7 0 Q 15 -1 20 1 M 9 4 l 10 -1 M 8 7 l 8 -1', null, '#646464');
    ctx.restore();
    ctx.save();
    ctx.translate(right.x, right.y);
    ctx.scale(-1, 1);
    ctx.rotate(mix(.42, .06, answer));
    ctx.lineWidth = 1.45;
    inkShape('M -125 58 L -51 12 L -17 -8 L -7 -7 L -2 7 L -19 16 L -46 32 L -124 82 Z', '#fff');
    inkShape('M -26 -3 L -18 12 M -22 1 L -20 5 M -49 15 Q -57 28 -69 34');
    const fold = close * 4;
    inkShape('M -10 -7 L -4 -8 Q 2 -12 10 -10 Q 15 -9 12 -6 L 5 -4 L 16 ' + (-5 + fold) + ' Q 21 -1 17 2 Q 19 6 14 7 Q 14 10 10 10 L -1 11 Q -6 10 -10 8 Z', '#fff');
    inkShape('M 5 -3 Q 8 1 12 ' + (1 + fold) + ' M 7 4 L 14 ' + (3 + close * 2) + ' M 6 7 L 11 8', null, '#646464');
    ctx.restore();
    if (close > .02) {
      ctx.globalAlpha *= close;
      ctx.lineWidth = 1.2;
      inkShape('M -4 -6 Q 3 -10 8 -6 Q 10 -3 7 -2 Q 3 -4 1 -1 M 5 1 Q 7 2 9 3', null);
    }
  } else {
    const leanIn = phase(time, .9, 2.23);
    const pullBack = phase(time, 2.56, 3.39);
    const nearness = leanIn - pullBack * .73;
    const kiss = phase(time, 1.81, 2.19) * (1 - phase(time, 2.51, 2.8));
    const surprise = phase(time, 2.12, 2.46) * (1 - phase(time, 2.83, 3.27));
    const smile = phase(time, 2.88, 3.46);
    if (headAtlas.naturalWidth) {
      portrait(432 + leanIn * 5, 357 + surprise * 2, false, time, {
        bodyTilt: -.04 - surprise * .024,
        tilt: -.036 - surprise * .036 + smile * .037,
        lean: -surprise * 3,
        headOffset: -phase(time, .7, 1.16) * 1.8,
      });
      portrait(680 - nearness * 134, 369 - nearness * 15, true, time, {
        bodyTilt: nearness * -.14,
        tilt: nearness * -.055 + smile * .042,
        lean: nearness * -4,
        headOffset: -nearness * 3,
      });
    } else {
      bust(444 + leanIn * 8, 282 + surprise * 3, false, {
      lean: -surprise * 2, tilt: -.09 - surprise * .09, bodyTilt: -.02,
      headOffset: 0, gaze: .75 - surprise, blink: .02, alarm: surprise,
      blush: phase(time, 2.17, 2.74), smile,
    });
    bust(666 - nearness * 116, 285 - nearness * 18, true, {
      lean: nearness * 2, tilt: .08 + nearness * .09, bodyTilt: nearness * .07,
      headOffset: -nearness * 2, gaze: .8, blink: kiss, kiss, blush: smile, smile: .4 + smile * .6,
    });
    }
    if (!headAtlas.naturalWidth && surprise > .08) {
      ctx.globalAlpha *= surprise;
      ctx.lineWidth = 2;
      inkShape('M 480 188 l 6 -14 M 492 197 l 12 -9 M 467 182 l 1 -15', null, '#666');
    }
  }
  ctx.restore();
}

function actorMarks(scene) {
  const right = scene?.id === 'fan' || scene?.id === 'plant';
  return { man: right ? 590 : 525, woman: 735 };
}

function reactionFrame(scene, elapsed, time) {
  const reaction = reactions[scene.id];
  const approach = phase(elapsed, 0, 1.28);
  const step = reducedMotion.matches ? 0 : Math.sin(approach * Math.PI * 4) * Math.sin(approach * Math.PI);
  const marks = actorMarks(scene);
  const tight = reaction.moment === 'cheek' || reaction.moment === 'hands';
  const manX = mix(marks.man, tight ? 480 : 463, approach);
  const womanX = mix(marks.woman, tight ? 549 : 562, approach);
  const manY = mix(496, 524, approach);
  const womanY = mix(496, 524, approach);
  const lift = phase(elapsed, .7, 1.66);
  const high = reaction.moment === 'highfive';
  const shared = ['highfive', 'hands', 'flower', 'photo', 'popcorn'].includes(reaction.moment);
  const handY = high ? 383 : 450;
  const manHand = shared ? { x: mix(manX + 20, 507, lift), y: mix(manY - 83, handY, lift), angle: high ? -lift * 1.1 : -.16, curl: lift } : undefined;
  const womanHand = shared ? { x: mix(womanX - 20, 517, lift), y: mix(womanY - 83, handY, lift), angle: high ? lift * 1.1 : .22, curl: lift } : undefined;
  const smile = phase(elapsed, .22, 1);
  const recoil = 1 - phase(elapsed, 0, .5);
  person(manX, manY, time, false, { hand: manHand, walk: step * 9, alarm: recoil * .16, smile, tilt: step * .032, gaze: .8 });
  person(womanX, womanY, time, true, { hand: womanHand, walk: -step * 8, alarm: recoil * .12, smile, tilt: step * .028, gaze: .8 });
  if (tight) {
    if (elapsed >= .25) closeup(reaction.moment, elapsed);
    return;
  }
  if (lift < .85) return;
  ctx.lineWidth = 1.7;
  if (reaction.moment === 'flower') {
    path([[515, 452], [512, 430]], null);
    oval(512, 427, 7, 7, '#fff');
    oval(512, 427, 2, 2, ink);
  } else if (reaction.moment === 'coffee') {
    box(manX + 17, 430, 18, 21, '#fff');
    box(womanX - 36, 430, 18, 21, '#fff');
    inkShape('M 487 425 q -6 -6 0 -11 M 535 425 q -6 -6 0 -11');
  } else if (reaction.moment === 'photo') {
    box(495, 429, 33, 24, '#fff');
    oval(512, 441, 6, 6, '#ddd');
  } else if (reaction.moment === 'popcorn') {
    path([[495, 437], [528, 437], [523, 459], [500, 459]], '#fff');
    for (let i = 0; i < 4; i++) oval(499 + i * 8, 435 - i % 2 * 3, 4, 4, '#fff');
  } else if (high) {
    const pulse = phase(elapsed, 1.53, 1.65) * (1 - phase(elapsed, 1.86, 2.1));
    ctx.save();
    ctx.globalAlpha *= pulse;
    inkShape('M 511 359 l 0 9 M 490 363 l 8 8 M 532 363 l -8 8');
    ctx.restore();
  }
}

function laptop(x, y, angle = 0, broken = false, paper = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const shell = paper ? '#ffffff' : '#f6f6f6';
  path([[-60, 0], [-70, -70], [52, -70], [60, 0]], shell);
  path([[-52, -10], [-61, -61], [44, -61], [51, -10]], broken ? '#f4f4f4' : '#eeeeee');
  if (broken) {
    path([[-9, -59], [1, -43], [-14, -35], [9, -24], [1, -11]], null, '#2a2a2a');
    path([[1, -43], [23, -46], [29, -57]], null, '#2a2a2a');
  } else {
    box(-44, -48, 79, 25, '#ffffff', null, 2);
    label('오류  03', -5, -30, 15, ink, 'center');
  }
  path([[-60, 0], [60, 0], [83, 13], [-48, 13]], shell);
  path([[-39, 4], [47, 4], [53, 8], [-36, 8]], '#a4a4a4');
  ctx.restore();
}

function drawProp(scene, x = scene.x + scene.w / 2, y = scene.y + scene.h - 5, angle = 0, phase = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  switch (scene.id) {
    case 'magnet':
      ctx.lineWidth = 13;
      path([[-18, -37], [-18, -18], [-13, -8], [0, -5], [13, -8], [18, -18], [18, -37]], null, '#505050');
      path([[-18, -37], [-18, -30]], null, '#ababab');
      path([[18, -37], [18, -30]], null, '#ababab');
      break;
    case 'copier':
      box(-65, -56, 130, 56, '#fafafa', ink, 5);
      path([[-63, -56], [-42, -71], [55, -71], [65, -56]], '#ffffff');
      box(-48, -35, 86, 20, '#e7e7e7');
      box(44, -39, 11, 11, phase ? coral : mint);
      if (phase) path([[-35, -28], [30, -28], [45, 9 + phase * 9], [-21, 9 + phase * 9]], '#ffffff');
      break;
    case 'fan':
      box(-27, -9, 54, 11, '#eeeeee');
      box(-6, -49, 12, 42, '#ffffff');
      oval(0, -62, 40, 40, '#f8f8f8');
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(0, -62);
        ctx.rotate(i * Math.PI / 2 + phase);
        oval(1, -17, 9, 17, '#cecece');
        ctx.restore();
      }
      oval(0, -62, 9, 9, mint);
      oval(0, -62, 34, 34, null, '#a9a9a9');
      break;
    case 'plant':
      path([[-24, -32], [23, -32], [16, -1], [-16, -1]], '#f5f5f5');
      path([[0, -31], [0, -67], [-15, -82]], null, '#6b6b6b');
      oval(-17, -77, 15, 9, '#e4e4e4');
      oval(15, -62, 19, 11, '#f9f9f9');
      oval(0, -92, 9, 12, '#ffffff');
      break;
    case 'drone':
      path([[-56, -27], [54, -27]], null, '#7c7c7c');
      box(-24, -39, 48, 23, '#f8f8f8', ink, 8);
      oval(0, -19, 9, 6, '#b7b7b7');
      for (const side of [-1, 1]) {
        box(side * 44 - 6, -32, 12, 13, '#eeeeee');
        oval(side * 44, -34, 14 + Math.abs(Math.sin(phase)) * 9, phase ? 3 : 1, '#929292', null);
      }
      break;
    case 'tape':
      path([[-27, 0], [-24, -29], [-8, -33], [12, -12], [31, -12], [33, 0]], '#ebebeb');
      oval(-10, -21, 12, 12, '#f9f9f9');
      oval(-10, -21, 5, 5, '#b0b0b0');
      break;
    case 'microwave':
      box(-52, -55, 106, 56, '#f8f8f8', ink, 5);
      box(-43, -46, 68, 36, phase ? '#ffffff' : '#dedede');
      for (let i = 0; i < 8; i++) box(-36 + i * 7, -42, 1, 28, '#a4a4a4', null);
      oval(40, -38, 6, 6, '#ffffff');
      box(34, -24, 12, 10, '#ededed');
      break;
    case 'projector':
      box(-39, -39, 77, 38, '#f8f8f8', ink, 7);
      oval(24, -20, 14, 14, '#dedede');
      oval(25, -21, 8, 8, phase ? '#ffffff' : '#ededed');
      for (let i = 0; i < 5; i++) box(-29 + i * 6, -28, 2, 15, '#999999', null);
      break;
  }
  ctx.restore();
}

function effects(scene, time) {
  const p = unit((time - .75) / (scene.beat - .75));
  const after = Math.max(0, time - scene.beat);
  const broken = time >= scene.beat;
  switch (scene.id) {
    case 'magnet': {
      drawProp(scene, mix(200, 480, p), mix(281, 268, p) - Math.sin(p * Math.PI) * 48, p * .4);
      const spin = Math.max(0, time - 1.5) * 5;
      for (let i = 0; i < 8; i++) {
        const a = spin + i * Math.PI / 4;
        const reach = 85 + 32 * Math.sin(spin + i);
        box(481 + Math.cos(a) * reach * p, 336 + Math.sin(a) * 58 * p, p * 10, p * 6, '#f8f8f8');
      }
      laptop(492 + Math.sin(spin) * p * 52, 397 - p * 61 - Math.sin(spin) * p * 15, spin * p * .52, broken);
      break;
    }
    case 'copier': {
      drawProp(scene, 140, 402, 0, p);
      laptop(mix(503, 150, ease(p)), mix(397, 349, p), p * .28, broken);
      for (let i = 0; i < 6; i++) {
        const age = unit((after - i * .16) / 1.3);
        if (age > 0) laptop(152 + age * (90 + i * 40), 359 + age * age * (61 + i * 13), age * i * .24, true, true);
      }
      break;
    }
    case 'fan': {
      drawProp(scene, 805, 401, 0, time * (3 + p * 14));
      for (let i = 0; i < 12; i++) {
        const x = 760 - (time * 250 + i * 79) % 650;
        const y = 286 + i * 12;
        if (p > .2) path([[x, y], [x - 12 - p * 43, y - 4]], null, '#adadad');
        if (broken) box(x, y + 13, 9, 8, '#ededed');
      }
      laptop(mix(505, 272, p) - Math.min(after, 1) * 62, 398 - Math.sin(p * 2) * 96 + Math.min(after, 1) ** 2 * 183, -p * 1.7 - Math.min(after, 1) * 2.3, broken);
      break;
    }
    case 'plant': {
      const lift = ease(after / 1.6);
      const x = mix(503, 610, lift);
      const y = mix(397, 229, lift);
      ctx.lineWidth = 7;
      path([[918, 362], [mix(918, 867, p), 362 - p * 134], [mix(918, 725, p), 362 - p * 117], [mix(918, x, p), mix(362, y - 16, p)]], null, '#666666');
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) oval(mix(912, x, p * i / 9), mix(353, y - 11, p * i / 9) - Math.sin(i / 9 * Math.PI) * p * 71, p * (8 + i), p * 6, scene.color, '#5a5a5a');
      laptop(x, y, Math.sin(after * 5) * lift * .38, broken);
      break;
    }
    case 'drone': {
      const climb = ease(after / 1.1);
      const droneX = mix(824, 500, p);
      const droneY = mix(161, 277, p) - climb * 250;
      drawProp(scene, droneX, droneY, Math.sin(time * 9) * .09, time * 21);
      if (p > .74) path([[droneX, droneY - 13], [510, 395 - climb * 254]], null, '#6b6b6b');
      laptop(503, 397 - climb * 254, Math.sin(time * 8) * climb * .6, broken);
      if (broken) box(426, 21, 156, 54, '#ffffff', '#666666', 0);
      if (broken) label('배송 완료', 503, 55, 19, cream, 'center');
      break;
    }
    case 'tape': {
      drawProp(scene, mix(652, 505, p) + after * 46, 401 - Math.sin(p * Math.PI) * 124, time * p * 6);
      laptop(503, 397 + Math.min(after, .75) * 95, after * 4.1, broken);
      ctx.lineWidth = 5;
      for (let i = 0; i < Math.floor(p * 11); i++) {
        const offset = (i * 17) % 78;
        path([[447 + offset, 331 + after * 32], [466 + offset, 402 + after * 21]], null, '#bbbbbb');
      }
      ctx.lineWidth = 2;
      break;
    }
    case 'microwave': {
      drawProp(scene, 101, 166, broken ? Math.sin(after * 40) * .08 : 0, p);
      if (!broken) laptop(mix(503, 101, ease(p)), mix(397, 153, p) - Math.sin(p * Math.PI) * 88, -p * .42, false);
      if (broken) {
        for (let i = 0; i < 32; i++) {
          const age = Math.max(0, after - (i % 8) * .09);
          const x = 107 + age * ((i * 53) % 290 - 25);
          const y = 147 - age * ((i * 61) % 330) + age ** 2 * 187;
          if (age > 0) oval(x, y, 4 + i % 5, 5 + i % 4, i % 3 ? '#ffffff' : '#e6e6e6');
        }
        laptop(110 + ease(after) * 154, 154 + unit(after) ** 2 * 241, after * 2.2, true);
      }
      break;
    }
    case 'projector': {
      drawProp(scene, 321, 151, 0, p);
      if (p < .13) { laptop(503, 397); break; }
      path([[344, 133], [606, 85], [618, 384]], 'rgba(100, 100, 100, .09)', '#aaaaaa');
      const shake = reducedMotion.matches ? 0 : Math.sin(time * 36) * p * 9;
      box(614 + shake, 106, 251, 200, '#eeeeee', '#bcbcbc');
      label('오류 03', 738 + shake, 203, 54, '#262626', 'center');
      if (broken) {
        for (let i = 0; i < 9; i++) {
          const age = unit((after - i * .09) / 1.3);
          if (age > 0) box(790 - age * (340 + i * 15), 190 + age * (98 + i * 15), 13 + age * 13, 10, scene.color);
        }
      }
      laptop(503, 397, broken ? -.1 : 0, broken);
      break;
    }
  }
  if (broken && after < .36 && !reducedMotion.matches) {
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const r = 9 + after * 115;
      path([[503 + Math.cos(a) * r, 333 + Math.sin(a) * r], [503 + Math.cos(a) * (r + 18), 333 + Math.sin(a) * (r + 18)]], null, scene.color);
    }
  }
}

function playEffect(cue) {
  if (!sound || audio?.state !== 'running') return;
  const notes = {
    start: [170], magnet: [190, 280], copier: [240, 160, 115],
    fan: [160, 126, 90], plant: [155, 215], drone: [270, 150],
    tape: [148, 115], microwave: [440, 125, 95], projector: [290, 120],
    finish: [440, 590],
  }[cue];
  notes.forEach((pitch, i) => {
    const t = audio.currentTime + i * .086;
    const voice = audio.createOscillator();
    const volume = audio.createGain();
    voice.type = cue === 'finish' ? 'sine' : 'triangle';
    voice.frequency.setValueAtTime(pitch, t);
    voice.frequency.exponentialRampToValueAtTime(pitch * .61, t + .1);
    volume.gain.setValueAtTime(.055, t);
    volume.gain.exponentialRampToValueAtTime(.0002, t + .105);
    voice.connect(volume).connect(audio.destination);
    voice.start(t);
    voice.stop(t + .11);
  });
}

function startScene(scene, button) {
  if (playback) return;
  returnFocus = button;
  if (sound && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume().then(() => playEffect('start')).catch(() => {});
  }
  playback = { scene, start: performance.now(), impact: false, finished: false };
  props.hidden = true;
  hintButton.hidden = true;
  caption.hidden = false;
  caption.textContent = scene.setup;
  status.textContent = '소동이 시작됐어요.';
  for (const replay of archive.querySelectorAll('button')) replay.disabled = true;
}

function endScene() {
  playback.finished = true;
  const { scene } = playback;
  found.add(scene.id);
  try { localStorage.setItem(storageKey, JSON.stringify([...found])); } catch { /* Still playable without persistence. */ }
  updateArchive();
  caption.hidden = false;
  caption.textContent = reactions[scene.id].line;
  status.textContent = found.size === scenes.length ? '모든 소동을 발견했어요!' : scene.title + ' 장면을 발견했어요.';
  backButton.hidden = false;
  if (document.activeElement === document.body) backButton.focus({ preventScroll: true });
  playEffect('finish');
}

function resetScene() {
  if (!playback?.finished) return;
  const replay = returnFocus?.closest('#archive');
  const id = playback.scene.id;
  playback = null;
  pointed = null;
  focused = null;
  backButton.hidden = true;
  caption.hidden = true;
  props.hidden = false;
  hintButton.hidden = false;
  status.textContent = '수리실을 둘러보고 물건을 눌러 보세요.';
  updateArchive();
  const target = replay ? archive.querySelector('[data-id="' + id + '"]') : returnFocus;
  target?.focus({ preventScroll: true });
}

function updateArchive() {
  const entries = scenes.map((scene, i) => {
    const entry = document.createElement('li');
    if (found.has(scene.id)) {
      const replay = document.createElement('button');
      replay.type = 'button';
      replay.dataset.id = scene.id;
      replay.textContent = scene.title;
      replay.disabled = Boolean(playback);
      replay.setAttribute('aria-label', scene.title + ' 다시 보기');
      replay.addEventListener('click', () => startScene(scene, replay));
      entry.append(replay);
    } else {
      const unknown = document.createElement('span');
      unknown.textContent = '미발견 ' + (i + 1);
      entry.append(unknown);
    }
    return entry;
  });
  archive.replaceChildren(...entries);
  count.textContent = found.size + ' / ' + scenes.length;
}

for (const scene of scenes) {
  const button = document.createElement('button');
  button.className = 'prop';
  button.type = 'button';
  button.setAttribute('aria-label', scene.prop);
  button.style.left = 100 * scene.x / WIDTH + '%';
  button.style.top = 100 * scene.y / HEIGHT + '%';
  button.style.width = 100 * scene.w / WIDTH + '%';
  button.style.height = 100 * scene.h / HEIGHT + '%';
  button.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') pointed = scene; });
  button.addEventListener('pointerleave', () => { pointed = null; });
  button.addEventListener('focus', () => { focused = scene; });
  button.addEventListener('blur', () => { focused = null; });
  button.addEventListener('click', () => startScene(scene, button));
  props.append(button);
}

hintButton.addEventListener('click', () => {
  hints = !hints;
  hintButton.setAttribute('aria-pressed', hints);
});
soundButton.addEventListener('click', () => {
  sound = !sound;
  soundButton.setAttribute('aria-pressed', sound);
  soundButton.textContent = sound ? '소리 켜짐' : '소리 꺼짐';
});
backButton.addEventListener('click', resetScene);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && playback?.finished) resetScene();
});

function draw(time) {
  const seconds = time / 1000;
  const scene = playback?.scene;
  const elapsed = scene ? Math.min(scene.duration + reactionSeconds, Math.max(0, (time - playback.start) / 1000)) : 0;
  const reacting = scene && elapsed >= scene.duration;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  room(seconds);
  const step = scene ? phase(elapsed, .27, 1.5) : 0;
  if (!reacting) {
    const marks = actorMarks(scene);
    const recoil = scene ? phase(elapsed, scene.beat - .28, scene.beat + .13) * (1 - phase(elapsed, scene.beat + .44, scene.beat + 1.2)) : 0;
    const concern = scene ? phase(elapsed, .34, 1.5) * (1 - phase(elapsed, scene.duration - .65, scene.duration)) : 0;
    const alarm = .25 * concern + recoil * .75;
    const walk = reducedMotion.matches ? 0 : Math.sin(step * Math.PI * 2) * 5;
    person(mix(550, marks.man, step), 496, seconds, false, { alarm, walk, tilt: -.048 + alarm * .14, gaze: -1 });
    person(mix(749, marks.woman, step), 496, seconds, true, { alarm: alarm * .88, walk: -walk * .6, tilt: -.055 + alarm * .094, gaze: .8 });
  }
  bench();

  const hover = pointed ?? focused;
  for (const prop of scenes) {
    if (prop === scene && prop.id !== 'plant' && !reacting) continue;
    const lit = !scene && (prop === hover || hints);
    if (lit) {
      ctx.save();
      ctx.globalAlpha = prop === hover ? .49 : .24;
      box(prop.x, prop.y, prop.w, prop.h, prop.color, prop.color, 8);
      ctx.restore();
    }
    drawProp(prop);
    if (lit) label(prop.prop, prop.x + prop.w / 2, prop.y - 7, 18, cream, 'center');
  }

  if (scene) {
    if (reacting) {
      const reactionTime = elapsed - scene.duration;
      if (reactionTime >= .22 && !playback.reacting) {
        playback.reacting = true;
        caption.hidden = true;
      }
      reactionFrame(scene, reactionTime, reducedMotion.matches ? 1 : seconds);
    } else {
      effects(scene, elapsed);
    }
    if (!playback.impact && elapsed >= scene.beat) {
      playback.impact = true;
      caption.textContent = scene.ending;
      playEffect(scene.id);
    }
    if (reacting && !playback.finished && elapsed >= scene.duration + reactionSeconds) endScene();
  } else {
    laptop(503, 397);
    if (!reducedMotion.matches && seconds % 3 < 1.3) label('…', 633, 304, 33, cream);
  }
  requestAnimationFrame(draw);
}

updateArchive();
requestAnimationFrame(draw);
