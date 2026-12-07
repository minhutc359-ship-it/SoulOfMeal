import type { Point, Shape, SpiritId } from './content.ts';

export const STORY_RULES = 4;
export const STORY_REGIONS = ['caldera', 'river', 'snow', 'storm', 'eclipse', 'ruins'] as const;
export type StoryRegion = typeof STORY_REGIONS[number];
export type StoryStep = 'meet' | 'search' | 'help' | 'clue' | 'puzzle' | 'battle' | 'report';

type Line = { who: string; text: string };
type Move = { shape: Shape; range: number; target?: 'player'; parryable: boolean };
type Boss = {
  name: string; art: string; hp: number; attack: number; speed: number; reach: number; windup: number;
  moves: [Move, Move, Move]; tips: [string, string, string];
};
type Chapter = {
  number: string; name: string; title: string; scene: string; guide: string; guideArt: SpiritId | 'lilia';
  clue: string; mechanism: string; gate: string; memory: string;
  opening: Line[]; clueText: string; task: string; options: [string, string, string]; order: [number, number, number];
  ending: Line[]; points: [Point, Point, Point, Point]; boss: Boss;
};

const line = (who: string, text: string) => ({ who, text });
const cone = (range: number): Move => ({ shape: 'cone', range, parryable: true });
const beam = (range: number): Move => ({ shape: 'line', range, parryable: true });
const ring = (range: number): Move => ({ shape: 'circle', range, parryable: false });
const mark = (range: number): Move => ({ ...ring(range), target: 'player' });
const at = (x: number, y: number) => ({ x, y });

export const OPENING = [
  { art: 'home', ...line('Lilia', 'Đêm trước Thất Vị, cả làng nhóm bếp như mọi ngày. Tiếng muỗng chạm thành nồi báo cho những người đi xa biết mình đã về đến nhà.') },
  { art: 'title', ...line('Người kể chuyện', 'Khi vầng trăng che kín mặt trời, Vạn Vị Chi Tâm vỡ. Lửa còn cháy, cơm còn nóng, nhưng cả làng cùng quên mùi món canh quen thuộc.') },
  { art: 'village', ...line('Bún Bò Hỏa Linh', 'Tôi vẫn nhớ mình đang chờ ai đó bên bếp. Lilia đang ở đầu làng. Ta hỏi chị ấy xem chuyện gì đã xảy ra.') },
  { art: 'village', ...line('Người kể chuyện', 'Bên thềm bếp có một đôi đũa còn sạch. Người chủ nhà đã quên tên người mình chờ, nhưng cứ đặt đôi đũa xuống rồi lại lấy ra lau. Từ ngày ấy, họ gọi những Vị Linh quên đường về là Lạc Linh.') },
];

export const EPILOGUE = [
  { art: 'village', ...line('Lilia', 'Mọi người cứ múc canh. Nếu nhớ được chuyện gì thì kể. Nếu hôm nay chỉ muốn ngồi ăn, ta đã để sẵn phần.') },
  { art: 'harbor', ...line('Phở Lam Vũ', 'Người giữ bến đã gỡ sợi dây từng dùng để buộc bè bỏ trốn. Hôm nay họ dùng chính sợi dây ấy để chằng bếp cho chuyến chợ nổi đầu mùa.') },
  { art: 'snow', ...line('Bánh Bao Bạch Ngọc', 'Ông gác trạm gửi xuống một giỏ bánh. Ông dặn nếu trong làng còn ai chưa nhớ tên mình, cứ mời người ấy ăn trước rồi hỏi tên sau.') },
  { art: 'home', ...line('Cà Phê Dạ Vũ', 'Mẻ cà phê đầu tiên tôi rang hơi cháy. Cha vẫn thường làm vậy. Lần này tôi sẽ mở cửa để cả làng cùng ngửi thấy.') },
  { art: 'caldera', ...line('Bún Bò Hỏa Linh', 'Thầy tự mang chiếc vá cũ đến. Thầy bảo nồi nước dùng đầu tiên của hai thầy trò từng mặn đến nỗi phải múc bỏ nửa nồi. Hóa ra chỉ mình tôi quên chuyện ấy.') },
  { art: 'village', ...line('Gỏi Cuốn Diệp Nhi', 'Em để thêm một chiếc bát ở cuối bàn. Ngày mai sẽ có người trở về.') },
];

export const CHAPTERS: Record<StoryRegion, Chapter> = {
  caldera: {
    number: 'II', name: 'Hỏa Thành Cố Đô', title: 'Giữ lửa cho người về', scene: 'caldera',
    guide: 'Lilia', guideArt: 'lilia', clue: 'Sổ chuyến than', mechanism: 'Van lò', gate: 'Bếp thiêng', memory: 'Hương sả trong chiếc vá',
    opening: [
      line('Bún Bò Hỏa Linh', 'Mảnh Chi Tâm trong bát canh trỏ về lò cũ. Bếp Trưởng từng dùng lò này sưởi cả một dãy phố mùa đói.'),
      line('Lilia', 'Khi ông ấy quên người mình nấu cho, lò cứ đòi thêm than. Đọc cuốn sổ bên đường hầm rồi tìm cách hạ áp.'),
    ],
    clueText: 'Nét bút của Bếp Trưởng vẫn rõ. Khóa than trước. Xả hơi để giảm áp. Chỉ khi lò đã yên mới dẫn lửa trở lại bếp.',
    task: 'Thao tác theo thứ tự trong sổ chuyến than.', options: ['Dẫn lửa', 'Khóa than', 'Xả hơi'], order: [1, 2, 0],
    ending: [
      line('Bếp Trưởng Hỏa Diệm', 'Ta nhớ rồi. Hồi dạy con nêm nước dùng, ta luôn bảo chờ thêm một nhịp trước khi nếm. Mùi sả này đúng là mùi bếp cũ.'),
      line('Lilia', 'Trong sổ có tên những người từng muốn giấu ký ức buồn vào linh thạch. Chuyến hàng cuối theo dòng Lam Giang. Ta đến đó.'),
    ],
    points: [at(130, 145), at(231, 205), at(315, 153), at(419, 193)],
    boss: { name: 'Bếp Trưởng Hỏa Diệm', art: 'forge', hp: 264, attack: 17, speed: 67, reach: 82, windup: 27,
      moves: [cone(85), mark(36), ring(72)], tips: ['Đỡ cú quét lò', 'Rời vòng than rơi', 'Lùi khỏi lò nung'] },
  },
  river: {
    number: 'III', name: 'Lam Giang Thủy Quốc', title: 'Nhịp cầu dưới nước', scene: 'harbor',
    guide: 'Lam Vũ', guideArt: 'chr_pho_lamvu', clue: 'Vạch triều', mechanism: 'Cầu nước', gate: 'Doi đá', memory: 'Bát nước dùng bên bến',
    opening: [
      line('Phở Lam Vũ', 'Con nước vẫn lên xuống, nhưng người làng nổi đã quên cách buộc bè. Chỉ còn tiếng tù và ở doi đá.'),
      line('Bún Bò Hỏa Linh', 'Hãy mở cầu cho họ về bờ. Dấu trên những kiện hàng giống hệt dấu dưới đáy vá.'),
    ],
    clueText: 'Vết xước trên cọc chỉ cách qua cầu. Mở rãnh nước để hạ dòng, buộc bè vào cọc, rồi nâng sàn cầu.',
    task: 'Ổn định dòng nước trước khi mở đường.', options: ['Buộc bè', 'Nâng sàn', 'Mở rãnh nước'], order: [2, 0, 1],
    ending: [
      line('Phở Lam Vũ', 'Cầu đã thông, người trên bè cũng về bờ rồi. Tôi nhớ bát đầu tiên mẹ cho tôi nếm, nước trong đến mức nhìn thấy hoa hồi ở đáy.'),
      line('Lilia', 'Thủy Xà đã thả tù và. Trong đó có giấy giao hàng. Người giữ kho chuyển những hũ linh thạch lên Bạch Tuyết Sơn để chúng khỏi nứt.'),
    ],
    points: [at(152, 174), at(228, 130), at(310, 205), at(417, 166)],
    boss: { name: 'Thủy Xà Lam Giang', art: 'tide', hp: 290, attack: 18, speed: 71, reach: 114, windup: 25,
      moves: [beam(123), mark(42), beam(143)], tips: ['Né ngang luồng nước', 'Rời xoáy nước', 'Đừng đứng thẳng luồng triều'] },
  },
  snow: {
    number: 'IV', name: 'Bạch Tuyết Sơn', title: 'Một chỗ bên bếp', scene: 'snow',
    guide: 'Bạch Ngọc', guideArt: 'chr_banhbao_bachngoc', clue: 'Dấu lửa', mechanism: 'Chốt cửa trạm', gate: 'Khe băng', memory: 'Chiếc bánh chia hai',
    opening: [
      line('Bánh Bao Bạch Ngọc', 'Người gác trạm đã để lại dấu cho khách lạc đường. Ông ấy vào kho ủ ấm thuốc men rồi cửa đóng băng.'),
      line('Lilia', 'Linh thạch hút hơi ấm từ kho. Đưa người gác ra ngoài trước khi lớp băng chạm tới bếp.'),
    ],
    clueText: 'Nhìn tro dưới khe cửa. Hạ chắn gió trước, nhóm bếp, rồi tháo chốt đá khi băng mềm.',
    task: 'Làm ấm trạm trú theo dấu tro.', options: ['Hạ chắn gió', 'Tháo chốt đá', 'Nhóm bếp'], order: [0, 2, 1],
    ending: [
      line('Bánh Bao Bạch Ngọc', 'Người gác đã ra khỏi kho và đang sưởi bên bếp. Ngày trước, ông từng chia cho tôi nửa chiếc bánh cuối cùng. Giờ đến lượt tôi chia phần của mình.'),
      line('Lilia', 'Sổ kho ghi linh thạch nhận điện từ đảo nổi. Nếu dòng điện còn chạy, Thất Vị sẽ lan tiếp.'),
    ],
    points: [at(121, 211), at(229, 167), at(318, 219), at(418, 143)],
    boss: { name: 'Băng Linh', art: 'frost', hp: 309, attack: 19, speed: 63, reach: 78, windup: 26,
      moves: [ring(66), beam(95), mark(48)], tips: ['Giữ khoảng cách khỏi băng', 'Né ngang dải gai', 'Rời dấu băng dưới chân'] },
  },
  storm: {
    number: 'V', name: 'Thiên Không Lôi Vực', title: 'Sợi dây giữ cầu', scene: 'storm',
    guide: 'Diệp Nhi', guideArt: 'chr_goicuon_diepnhi', clue: 'Phiến dẫn điện', mechanism: 'Cầu dẫn lôi', gate: 'Đảo phát điện', memory: 'Ấm trà lúc sấm',
    opening: [
      line('Gỏi Cuốn Diệp Nhi', 'Người trên đảo buộc dây để khách sang cầu lúc sấm. Bây giờ dòng điện chạy qua cả tay vịn.'),
      line('Lilia', 'Ta cắt mạch cầu để sang đảo trước. Máy cấp điện cho kho vẫn chạy trên mạch riêng.'),
    ],
    clueText: 'Sơ đồ chỉ một đường an toàn. Nối đất trước. Gạt cầu dao đầu cầu để ngắt điện trên tay vịn. Cuối cùng kéo dây cầu về.',
    task: 'Ngắt điện ở tay vịn rồi kéo lại cầu.', options: ['Kéo dây cầu', 'Gạt cầu dao', 'Nối đất'], order: [2, 1, 0],
    ending: [
      line('Gỏi Cuốn Diệp Nhi', 'Em nhớ những buổi có sấm. Người gác pha trà cho cả hai đầu cầu, để ai phải đợi cũng có chỗ ngồi.'),
      line('Lilia', 'Lôi Thần vừa buông tay khỏi máy phát. Mạch chính đã tắt, nhưng sợi dây dẫn về Dạ Vực vẫn ấm. Dạ Vũ từng giữ chìa khóa ở đó.'),
    ],
    points: [at(139, 161), at(222, 219), at(313, 146), at(414, 203)],
    boss: { name: 'Lôi Thần', art: 'thunder', hp: 323, attack: 20, speed: 78, reach: 111, windup: 23,
      moves: [beam(117), beam(137), mark(49)], tips: ['Né ngang tia sét', 'Đổi hướng khi tia kéo dài', 'Rời vùng sét dồn'] },
  },
  eclipse: {
    number: 'VI', name: 'Dạ Vực Vô Vị', title: 'Mẻ cà phê rang cháy', scene: 'eclipse',
    guide: 'Dạ Vũ', guideArt: 'chr_caphe_davu', clue: 'Hũ cà phê', mechanism: 'Ấn giữ ký ức', gate: 'Điện Nhật Thực', memory: 'Mùi cà phê của cha',
    opening: [
      line('Cà Phê Dạ Vũ', 'Tôi từng canh kho này. Tôi tự tay gửi vào đây mùi cà phê của cha. Khi ông mất, mùi ấy làm tôi không ngủ được.'),
      line('Lilia', 'Chị đã giúp vận hành kho. Chị nghĩ ai cũng sẽ nhận lại thứ đã gửi. Đến khi máy giữ luôn cả ký ức vui, chị mới nhận ra mình nhầm.'),
    ],
    clueText: 'Dưới đáy hũ có lời Dạ Vũ viết cho chính mình. Gọi tên người gửi, mở nắp hũ rồi đưa gần lửa cho mùi thoát ra.',
    task: 'Gỡ ấn theo lời nhắn trên hũ.', options: ['Gọi tên', 'Đưa gần lửa', 'Mở nắp'], order: [0, 2, 1],
    ending: [
      line('Cà Phê Dạ Vũ', 'Cha luôn rang hơi cháy mẻ đầu tiên. Tôi quên mất hồi ấy hai cha con mở toang cửa sổ rồi cười đến chảy nước mắt.'),
      line('Lilia', 'Kẻ Gác đã buông chìa. Còn một buồng lõi sau điện. Hãy đem theo tất cả những ký ức mọi người tự nguyện chia sẻ.'),
    ],
    points: [at(135, 207), at(225, 146), at(319, 195), at(421, 155)],
    boss: { name: 'Kẻ Gác Nhật Thực', art: 'shadow', hp: 343, attack: 21, speed: 79, reach: 96, windup: 22,
      moves: [cone(105), ring(77), beam(126)], tips: ['Đỡ nhát chém bóng', 'Lùi khỏi vành tối', 'Né ngang đường chém'] },
  },
  ruins: {
    number: 'VII', name: 'Di Tích Vạn Vị', title: 'Bữa tiệc của người trở về', scene: 'ruins',
    guide: 'Lilia', guideArt: 'lilia', clue: 'Hồ sơ linh thạch', mechanism: 'Mâm phục vị', gate: 'Buồng lõi', memory: 'Mâm cơm Vạn Vị',
    opening: [
      line('Lilia', 'Người xưa dùng linh thạch để lưu ký ức của những người mất nhà. Cỗ máy học cách gạt cảm xúc ra để chứa được nhiều hơn. Cứ vậy, nó lấy luôn lý do khiến ta muốn nhớ.'),
      line('Bún Bò Hỏa Linh', 'Đặt những món họ đã trao lên mâm. Nếu Chi Tâm nghe được chúng ta từng nấu cho ai, nó sẽ tìm được đường về.'),
    ],
    clueText: 'Bản vẽ cuối chỉ cách kéo lõi ra khỏi mạch giữ. Cắt dòng nuôi máy, mở ngăn hũ, rồi đặt mâm ký ức vào giữa.',
    task: 'Mở đường trả ký ức cho người gửi.', options: ['Đặt mâm', 'Cắt dòng', 'Mở ngăn hũ'], order: [1, 2, 0],
    ending: [
      line('Thực Thể Vô Vị', 'Nếu tôi trả chúng lại, các người cũng sẽ nhớ lúc mất nhau.'),
      line('Lilia', 'Chị biết. Chị muốn cùng họ nhớ cả ngày hôm ấy và những ngày đã ngồi ăn với nhau.'),
      line('Bún Bò Hỏa Linh', 'Chi Tâm sáng rồi. Về làng thôi. Lần này hãy mời người giữ kho ngồi chung.'),
    ],
    points: [at(145, 163), at(227, 213), at(313, 140), at(420, 192)],
    boss: { name: 'Thực Thể Vô Vị', art: 'hollow', hp: 383, attack: 23, speed: 76, reach: 109, windup: 22,
      moves: [beam(120), mark(52), ring(86)], tips: ['Né ngang luồng rút vị', 'Rời dấu linh thạch', 'Lùi khỏi vòng lõi'] },
  },
};

export const STORY_STEPS: readonly StoryStep[] = ['meet', 'search', 'help', 'clue', 'puzzle', 'battle', 'report'];

export function isStoryRegion(id: string): id is StoryRegion { return Object.hasOwn(CHAPTERS, id); }
