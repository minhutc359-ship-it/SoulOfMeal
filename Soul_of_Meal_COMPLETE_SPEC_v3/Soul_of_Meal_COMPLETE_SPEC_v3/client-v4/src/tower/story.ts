import { CYCLE } from './world.ts';
import type { Biome } from './world.ts';

const chapters = [
  ['Tro bếp còn ấm', 'Đêm Thất Vị, cả làng thức dậy mà không còn nhớ mùi bữa tối hôm trước. Lilia mở cuốn sổ bếp và chỉ tìm thấy một hàng chữ còn đọc được: “Hãy gọi tên người đã nấu.”', 'Nấm Vương trao lại chiếc muôi gỗ của Lilia. Cậu chạy theo mùi cháo nấm lên tháp vì tin người đầu bếp vẫn đang chờ mình. Một cái tên hiện lên ở trang đầu.'],
  ['Chiếc cối thề', 'Bia đá ghi tên những gia đình từng gửi một món ăn lên tháp. Giữa các hàng tên có một khoảng bị đục. Dưới đó, dấu tay trẻ con còn nguyên trên đá.', 'Vệ Linh Thạch Ấn nhớ người thợ đã đục tên chính mình để lùi phần ăn cho người khác. Khi Vị Linh đọc tên ông thành tiếng, chiếc cối tự xoay và mở lối xuống đầm.'],
  ['Bữa cơm mùa lũ', 'Mỗi búp sen giữ một tiếng gọi từ mái nhà đã chìm. Thiềm Vương canh nồi cơm cứu đói, tưởng rằng khách lên tháp đến để lấy phần của người mất tích.', 'Vị Linh múc phần đầu tiên đặt xuống nước. Thiềm Vương nhớ ra tên những người mình từng cứu. Dòng nước rút, để lại một con đường lên núi tuyết.'],
  ['Lời hẹn dưới tuyết', 'Băng Linh ôm một bát thuốc đã nguội. Người hái thuốc hẹn trở lại trước mùa tuyết, nhưng tấm tên bên bếp bị băng phủ kín.', 'Tên người hái thuốc là Tùng. Ông trở về mỗi năm để đặt một bó củi, cho đến khi bàn tay không còn xách nổi. Lớp băng tan, để lộ chỗ giấu mồi lửa.'],
  ['Mồi lửa cuối', 'Bếp Trưởng đốt những trang sổ trắng để giữ lò khỏi tắt. Ông sợ rằng rời bếp một nhịp thì cả làng sẽ quên nhóm lửa.', 'Khi Vị Linh giữ lò thay ông, Bếp Trưởng mới dám mở cửa bếp. Bên ngoài có một hàng người xếp đợi, mỗi người mang theo một thanh củi.'],
  ['Tín hiệu qua đèo', 'Sấm trên đỉnh kể cùng một câu rồi đứt ở âm cuối. Dưới chân Lôi Thần có những cột đèn ghi tên từng làng bị chia cắt.', 'Lôi Thần ngừng gọi về phía đèo và nghe thấy người bên kia đáp lại. Tiếng gọi ấy mở đường vào phòng chứa những ký ức đã vỡ.'],
  ['Đèn trong tinh thể', 'Mỗi mảnh đá giữ một cách nhớ khác nhau về cùng một món. Tinh Thạch Đăng Vệ đem cất tất cả vì sợ một ký ức có thể loại bỏ những ký ức còn lại.', 'Các mảnh ký ức cùng sáng khi đặt chung trong đèn. Lời kể của từng người hiện ra riêng, và vị món ăn trở về trong cả những phiên bản khác nhau.'],
  ['Hạt giống gửi khách', 'Trong vườn có bát úp ghi tên những người từng rời làng. Bạch Hạc giữ nước tưới cho từng bát, chờ ngày họ về nhận cây.', 'Bạch Hạc trao hạt giống cho Vị Linh mang xuống làng. Một vài người sẽ về. Những người ở lại vẫn có thể tiếp tục trồng phần cây của họ.'],
  ['Người mở cổng', 'Vạc Vô Vị canh bản gốc của cuốn sổ. Người mở tháp từng viết rằng mình chỉ muốn giữ một bữa cơm gia đình thêm một ngày.', 'Vị Linh nhận ra Thất Vị xuất hiện khi tháp khóa kín những món ăn được gửi vào. Chiếc vạc nhường cuốn sổ với điều kiện các tên trong đó phải được đọc ở ngoài đời.'],
  ['Trả vị cho người nhớ', 'Thực Tinh Linh tìm đến ánh sáng của các trang sổ mới nối lại. Nó nuốt cả những mảnh ký ức chưa có ai đứng ra nhận.', 'Bữa cơm đầu tiên ở làng trở lại sau đêm Thất Vị. Lilia để một chiếc bát trống bên cửa. Người đi qua tháp có thể tiếp tục mang về những câu chuyện chưa được kể.'],
  ['Đèn chưa tắt', 'Phía trên những tầng đã biết, đèn Cổ Thành lần lượt sáng lên. Đó là ký ức của những người từng đến làng ăn một bữa rồi đi.', 'Oni Vạc Đồng mở cửa bếp tập thể. Trên tường còn những thẻ tre chờ ghi tên khách đến sau.'],
  ['Ký ức biến dị', 'Những món bị thất lạc lâu nhất đã đổi hình. Một số thậm chí chỉ còn lại cảm giác có người đợi mình về.', 'Điểu Linh Đoạn Mạch thắp lồng đèn từ những câu chuyện chưa trọn. Mỗi lần leo tiếp, tháp chọn một câu chuyện khác để dẫn đường.'],
] as const;

export function chapterEntry(floor: number, biome: string) {
  if ((floor-1)%10!==0) return '';
  const index = CYCLE.findIndex(region=>region.biome===biome);
  return chapters[index]?.[1] ?? '';
}

export function towerJournal(best: number, defeated: Biome[]) {
  return chapters.slice(0,best>=100?12:10).map(([title, intro, ending],index)=>({
    title,
    region:CYCLE[index]!.name,
    intro:index>=10 || index<=Math.floor(best/10)?intro:'',
    ending:(index<10 ? best>=(index+1)*10 : defeated.includes(CYCLE[index]!.biome))?ending:'',
  }));
}

// The guest's promise is independent of seed, hero, daily reset and replays.
export const keepsakes = {
  bowl: 'Đặt thêm một chiếc bát',
  bell: 'Treo chuông trước hiên',
} as const;
export type Keepsake = keyof typeof keepsakes;
const letters = [
  ['Hỏa Linh', 'Có ai vừa gõ cửa không? Từ đêm Thất Vị, cứ đến bữa là em lại nghe ba tiếng gõ.'],
  ['Bạch Ngọc', 'Chiếc muôi Nấm Vương trả lại có ba vết khía ở cán. Lilia bảo mỗi vết là một lần có người đến ăn nhờ.'],
  ['Diệp Nhi', 'Ở chân cối có vết phấn. Đứa trẻ năm ấy vẫn nhớ đường về.'],
  ['Lam Vũ', 'Nước đã rút. Dưới nền bếp cũ là một hàng dấu chân nhỏ đi từ nhà này sang nhà khác.'],
  ['Dạ Vũ', 'Tùng không để thuốc trên bậu cửa. Ông giấu nó trong bó củi để người nhận khỏi ngại.'],
  ['Hỏa Linh', 'Bếp Trưởng vừa mở cửa. Trong hàng người mang củi, em nhận ra đứa bé ở chân cối. Tóc bà bạc trắng rồi.'],
  ['Bạch Ngọc', 'Bên kia đèo đáp lại ba tiếng gõ. Hóa ra nhà nào cũng có một người như bà.'],
  ['Diệp Nhi', 'Mỗi mảnh tinh thể kể một công thức khác. Nhưng ở cuối trang đều có cùng một dặn dò.'],
  ['Lam Vũ', 'Lilia nhận ra nét chữ của mẹ mình. “Nấu dư một phần. Đừng hỏi khách từ đâu đến.”'],
  ['Dạ Vũ', 'Bà cụ nhớ tên cả làng, trừ tên mình. Ta sẽ gọi bà bằng cái tên lũ trẻ vẫn gọi.'],
  ['Hỏa Linh', 'Bà Ngoại! Cửa mở rồi. Ba tiếng gõ lần này vang từ phía trong.'],
] as const;
const answers = {
  bowl: [
    'Em úp chiếc bát cạnh nồi. Khi nào tìm ra chủ nhân tiếng gõ, mình sẽ mời người ấy ăn trước nhé.',
    'Cái bát đã tự lật lên. Trong lòng bát có một hạt gạo còn nóng.',
    'Đứa trẻ từng dùng ngón tay vẽ chiếc bát này lên đá để chỉ đường cho người đói.',
    'Mình thả bát xuống. Nó trôi ngược dòng, dừng đúng chỗ mái nhà cuối cùng vừa nhô lên.',
    'Trong bát có mùi gừng. Tùng đã trở về trước chúng ta.',
    'Bà cầm bát bằng hai tay. “Nhà này vẫn để phần ta à?”',
    'Chúng ta chuyền bát qua đèo. Đến làng cuối, bát vẫn đầy.',
    'Ở mảnh đá cuối, em thấy chiếc bát trống đặt cạnh mâm cơm nhà mình.',
    'Lilia múc thêm một muôi. Mẹ cô đã dạy cả làng nấu dư như thế.',
    'Tôi khắc tên bà dưới đáy bát. Để ai ăn hết phần mình cũng nhìn thấy.',
    'Bà đẩy bát sang cho em. “Cháu đi xa nhất, cháu ăn trước.” Lần đầu tiên em nhớ vị cơm nhà.',
  ],
  bell: [
    'Em buộc sợi chỉ đỏ vào chuông. Người về muộn chỉ cần kéo nhẹ, cả bếp sẽ nghe thấy.',
    'Gió im mà chuông reo ba lần. Ở phía tháp, có tiếng muôi gõ đáp.',
    'Dấu phấn chỉ đúng về phía có tiếng chuông. Đứa trẻ đã dẫn cả xóm về đây.',
    'Mỗi mái nhà nhô lên, chuông lại ngân một tiếng. Đủ mười hai nhà rồi.',
    'Sợi chỉ đỏ còn vương trên bó củi. Tùng đã kéo chuông nhưng chẳng đợi ai ra đón.',
    'Bà cụ cười. “Ngày ấy tay ta bé quá, không với đến sợi chỉ.”',
    'Chuông nhà mình vừa dứt, chuông bên đèo đã nối lời. Chưa làng nào bị quên.',
    'Tiếng chuông chạy qua từng mảnh đá. Chúng ghép thành hình một cánh cửa.',
    'Lilia nối dài sợi chỉ để trẻ con cũng gọi được cửa.',
    'Tôi khắc tên bà lên quả chuông. Mỗi lần có khách, cả làng sẽ gọi bà.',
    'Bà kéo nhẹ sợi chỉ. Từ khắp các nẻo đường, những người từng ăn nhờ mang cơm tới mời bà.',
  ],
} as const;

export function letter(best: number, choice: unknown, requested = Infinity) {
  const last = Math.min(letters.length - 1, Math.max(0, Math.floor(best / 10)));
  const page = Number.isInteger(requested) ? Math.max(0, Math.min(last, requested)) : last;
  const [speaker, line] = letters[page]!;
  const selected: Keepsake | undefined = choice === 'bell' || choice === 'bowl' ? choice : undefined;
  return { page, last, speaker, line, selected, reply: selected ? answers[selected][page] : '',
    title: page === 10 ? 'Cánh cửa mở vào trong' : chapters[page]![0] };
}

export function leavePromise(store: import('../core/save.ts').SaveStore, choice: Keepsake) {
  return store.transact(draft => {
    const saved = letter(0, draft.quest.towerPromise).selected;
    if (saved) return { changed:false, value:saved };
    draft.quest.towerPromise = choice;
    return { changed:true, value:choice };
  });
}
