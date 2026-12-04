const FEELINGS = [
  '설레는', '느긋한', '용감한', '반짝이는', '호기심많은', '다정한', '씩씩한', '졸린', '배고픈', '신나는',
  '수줍은', '엉뚱한', '재빠른', '포근한', '명랑한', '꿈꾸는', '산책하는', '노래하는', '춤추는', '여행하는',
  '웃는', '당당한', '차분한', '상냥한', '유쾌한', '부지런한', '자유로운', '똑똑한', '따뜻한', '싱그러운',
];
const NAMES = [
  '여권', '캐리어', '비행기', '지구본', '나침반', '배낭', '구름', '무지개', '고양이', '강아지',
  '수달', '펭귄', '여우', '판다', '고래', '다람쥐', '알파카', '토끼', '부엉이', '코알라',
  '크루아상', '젤라토', '와플', '마카롱', '라떼', '레몬', '망고', '올리브', '해바라기', '별똥별',
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// The number grows with each try, so a busy name list still ends in a free name.
function candidate(attempt) {
  const name = pick(FEELINGS) + pick(NAMES);
  return attempt === 0 ? name : name + Math.floor(Math.random() * 10 ** (attempt + 1));
}

// isAvailable asks the server; the server's unique index has the final say when saving.
export async function randomNickname(isAvailable) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const name = candidate(attempt);
    if (await isAvailable(name)) return name;
  }
  throw new Error('이름을 만들지 못했어요. 다시 눌러 주세요.');
}
