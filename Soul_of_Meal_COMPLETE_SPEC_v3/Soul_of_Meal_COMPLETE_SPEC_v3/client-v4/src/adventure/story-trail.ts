import type { Point } from './content.ts';
import type { StoryRegion } from './story-content.ts';

export type TrailStep = 'search' | 'help';
type TrailScene = Point & {
  title: string;
  objective: string;
  confirm: string;
  lines: readonly { who: string; text: string }[];
};

const line = (who: string, text: string) => ({ who, text });

export const FOREST_TRAIL: Record<TrailStep, TrailScene> = {
  search: { x: 147, y: 132, title: 'Bờ suối cạn', objective: 'Ra bờ suối tìm dấu đường Diệp Nhi đã đi.', confirm: 'Lần theo rễ cây', lines: [
    line('Bún Bò Hỏa Linh', 'Nước còn chảy dưới đá, nhưng cái máng mang nước về làng đã khô. Ai đó buộc lá non lên cành thấp. Diệp Nhi từng dùng dấu này để nhắc người hái rau chừa lại phần rễ.'),
    line('Người kể chuyện', 'Dưới lòng máng có những dấu chân đã ngả xanh. Chúng hướng về phía đập rễ, cùng chiều với vệt nước còn đọng trên đá.'),
  ] },
  help: { x: 302, y: 157, title: 'Đập rễ Diệp Nhi', objective: 'Gỡ chỗ rễ chắn dòng nước và tìm Diệp Nhi.', confirm: 'Gỡ rễ để nước về làng', lines: [
    line('Gỏi Cuốn Diệp Nhi', 'Em nhớ mình đang đợi nồi sôi nhưng quên đã nhóm bếp ở đâu. Nấm Vương cũng ngửi thấy mùi canh, nên nó gom hết nước trong rừng về ổ.'),
    line('Bún Bò Hỏa Linh', 'Em cứ men theo máng về làng. Lilia để bếp sáng. Anh sẽ tìm dấu bào tử, mở đường qua bãi nấm rồi mang nguyên liệu về nấu đúng nồi canh ấy.'),
    line('Gỏi Cuốn Diệp Nhi', 'Mẹ em dặn chỉ ngắt ngọn mềm. Hễ nghe tiếng lách tách dưới lá thì lùi lại; bào tử của Nấm Vương sắp nổ ở ngay chỗ đó.'),
  ] },
};

export const STORY_TRAILS: Record<StoryRegion, Record<TrailStep, TrailScene>> = {
  caldera: {
    search: { x: 171, y: 210, title: 'Sân xưởng cũ', objective: 'Tìm người còn trực ở sân xưởng cũ.', confirm: 'Mượn chiếc đèn che gió', lines: [
      line('Thợ lò Tâm', 'Tôi ghi một vạch lên cửa mỗi khi chủ lò quên tên một người làm. Đến vạch thứ sáu ông quên cả tôi. Sáng hôm sau, khi tôi dọn mâm, ông vẫn đặt cho tôi một chén nước.'),
      line('Bún Bò Hỏa Linh', 'Thầy cũng làm thế khi dạy tôi. Dù đang giận vì tôi bỏ bếp, thầy lúc nào cũng đẩy chén nước qua trước rồi mới hỏi tôi đã đi đâu.'),
      line('Thợ lò Tâm', 'Một người học việc đang kẹt trong trạm chia than. Cầm đèn này đi. Che bấc nếu nghe đường hầm rít. Trong ấy cả gió lẫn khói đều đi ngược chiều.'),
    ] },
    help: { x: 273, y: 120, title: 'Trạm chia than', objective: 'Đưa đèn đến trạm chia than và dẫn người học việc ra ngoài.', confirm: 'Đưa em ra sân xưởng', lines: [
      line('Học việc An', 'Em chờ thầy đánh ba tiếng vào ống khói để biết giờ nghỉ. Hôm nay ông đánh cả chục tiếng. Lần nào ông cũng hỏi có ai còn đang đợi cơm.'),
      line('Lilia', 'Cả dãy phố được sưởi bằng lò chung. Khi người ta gửi ký ức đói rét vào linh thạch, Bếp Trưởng cũng gửi theo ký ức về lần đầu ông nhóm lò cho họ. Giờ ông chỉ nhớ phải giữ lửa.'),
      line('Học việc An', 'Em đi được rồi. Cuốn sổ ngoài đường hầm ghi cả cách ngắt lò và tên người đến lấy than. Nếu gặp thầy, nói giùm em rằng chuyến than hôm nay đã giao xong.'),
    ] },
  },
  river: {
    search: { x: 121, y: 123, title: 'Bè chợ bỏ neo', objective: 'Hỏi người giữ bến vì sao các bè chưa cập bờ.', confirm: 'Mang dây bện đi cứu bè', lines: [
      line('Cô Sáu giữ bến', 'Từ ngày mất vị, người trên bờ quên tên những nhà bán hàng trên bè. Có người nghĩ họ bỏ đi vì nợ. Tôi thấy đèn còn cháy nên tối nào cũng để lại thúng gạo ở mép nước.'),
      line('Phở Lam Vũ', 'Mẹ tôi từng mở hàng trên một chiếc bè như thế. Tôi còn nhớ chiếc nồi nặng thế nào. Tên người buộc bè giúp mẹ thì tôi quên mất.'),
      line('Cô Sáu giữ bến', 'Thắt nút tám như vầy. Chú chèo bè ở cọc ngoài sắp mất sào. Buộc bè giúp chú, rồi nhờ chú chỉ vạch triều. Mở cầu sai lúc nước lên thì bè lật hết.'),
    ] },
    help: { x: 281, y: 114, title: 'Cọc neo ngoài', objective: 'Buộc lại dây cho chiếc bè đang trôi.', confirm: 'Buộc nút tám vào cọc', lines: [
      line('Chú chèo bè', 'Tôi vừa định cắt neo để cả bè trôi qua eo. Từ khi Thủy Xà giấu tù và dưới nước, người giữ cầu không còn nghe ai xin qua.'),
      line('Phở Lam Vũ', 'Chú cứ dắt bè theo sợi dây này. Tụi cháu mở cầu trước, rồi sẽ xin Thủy Xà trả tù và. Lúc ấy ai còn ngoài dòng cũng sẽ biết đường vào.'),
      line('Chú chèo bè', 'Dưới cầu có ba ngấn nước. Chỗ đá bị cào là vạch tôi dùng để chỉ người trực ca đêm cách hạ nước. Đọc từ vết sâu nhất.'),
    ] },
  },
  snow: {
    search: { x: 175, y: 129, title: 'Nhà đón đường tuyết', objective: 'Ghé nhà đón đường tuyết để lấy đồ cứu người.', confirm: 'Mang khăn và bình nước ấm', lines: [
      line('Bưu tá Mây', 'Có người nhìn thấy ông gác ngồi tựa vào cửa kho. Ông giữ cửa từ đêm trước vì trong kho có thuốc hạ sốt cho trẻ con dưới thung lũng.'),
      line('Bánh Bao Bạch Ngọc', 'Lúc nhỏ tôi ngủ ở trạm một đêm. Ông nói dù bão có phủ lối, cứ men theo các túm vải đỏ. Mải nghĩ đến giỏ bánh của ông, tôi chưa từng hỏi ai đem vải lên buộc.'),
      line('Bưu tá Mây', 'Chiếc khăn cuối ở trên móc. Ra chỗ cột đèn, buộc thắt nút cách nhau đúng một sải tay. Khi bếp ấm lên, ông sẽ lần theo dây mà về được.'),
    ] },
    help: { x: 282, y: 128, title: 'Cột đèn phủ băng', objective: 'Nối dây từ cột đèn tới lối ra kho.', confirm: 'Buộc dây cứu hộ', lines: [
      line('Bánh Bao Bạch Ngọc', 'Có tiếng gõ bên kia lớp băng. Ông nghe được chứ? Mỗi nút vải đỏ cách nhau một sải. Khi cửa bật ra, ông bám dây đi về chỗ có đèn nhé.'),
      line('Người gác trạm', 'Ta nghe. Ta đã ôm bình thuốc từ tối. Ta nhớ tên từng đứa trẻ nhưng lại quên cách nhóm cái bếp của chính mình. Nếu các cháu tìm thấy dấu tro, dấu đó do ta để lại.'),
      line('Lilia', 'Dây đã chắc. Ta làm tan băng ở cửa trước, rồi giải phóng linh thạch khỏi Băng Linh để bếp thôi bị rút hơi ấm. Giữ sẵn bình nước ở đầu dây cho ông ấy.'),
    ] },
  },
  storm: {
    search: { x: 179, y: 123, title: 'Xưởng cuốn dây', objective: 'Tìm người biết sơ đồ điện của đảo nổi.', confirm: 'Nhận vỏ cách điện', lines: [
      line('Thợ dây Trúc', 'Tôi biết hai cuộn dây đi đâu. Cuộn nhỏ nối tay vịn với đảo. Cuộn lớn dẫn điện vào linh thạch trên núi. Họ đặt cùng ký hiệu khiến ai cũng tưởng ngắt một cái là cả hai dừng.'),
      line('Gỏi Cuốn Diệp Nhi', 'Ở rừng, suối dưới chân cũng chạy trong rễ cây nhưng cắt một nhánh đâu làm cả nguồn ngừng chảy. Cháu sẽ tìm đầu dây nhỏ trước.'),
      line('Thợ dây Trúc', 'Lên đầu cầu bọc tay quay bằng vỏ này. Có ba người còn chờ bên kia. Họ đặt ấm trà ở lối quay về, phòng khi ta chưa sửa kịp mà trời đổ mưa.'),
    ] },
    help: { x: 273, y: 184, title: 'Chòi chờ qua cầu', objective: 'Bọc tay quay và báo khách lánh xa tay vịn.', confirm: 'Bọc tay quay, phát tín hiệu', lines: [
      line('Người chờ cầu', 'Chúng tôi tưởng người phát điện bỏ ca. Lần nào sấm nổi, ông ấy cũng kéo chuông hai tiếng. Tối nay nghe đủ hai tiếng, chỉ có cầu chưa hạ.'),
      line('Gỏi Cuốn Diệp Nhi', 'Mọi người cứ uống trà và lùi khỏi lan can. Cháu bọc tay quay xong sẽ kéo chuông ba tiếng. Khi đó đường qua mới thật sự an toàn.'),
      line('Lilia', 'Có vết cháy trên tay quay. Phiến dẫn ở đầu cầu ghi thứ tự nối đất. Khi qua tới đảo, ta sẽ xem vì sao Lôi Thần cứ giữ máy chạy lúc không còn ai yêu cầu.'),
    ] },
  },
  eclipse: {
    search: { x: 180, y: 163, title: 'Quầy nhận ký ức', objective: 'Mở biên nhận ở quầy để biết ký ức được cất ở đâu.', confirm: 'Đem biên nhận đến kho', lines: [
      line('Cà Phê Dạ Vũ', 'Những người đầu tiên tới đây xin gửi một ngày khó sống. Tôi đưa giấy hẹn để họ có ngày quay lại. Về sau cỗ máy tự mở hũ khi chủ nhân ngủ, chẳng còn ai ký giấy gì nữa.'),
      line('Lilia', 'Tôi từng gửi cả buổi chiều mẹ mất. Mấy tháng sau, tôi nếm lại món canh bà hay nấu mà chẳng nhớ vì sao mình thấy vui. Tôi giữ tờ biên nhận chỉ để biết có một thứ thuộc về tôi ở đây.'),
      line('Cà Phê Dạ Vũ', 'Chị vẫn giữ được biên nhận là may. Trong kho có hũ không còn nhãn. Ta đem danh sách người gửi đến để không trả nhầm ký ức cho nhau.'),
    ] },
    help: { x: 270, y: 228, title: 'Kệ hũ không tên', objective: 'Gắn lại tên người gửi trước khi mở ấn ở Dạ Vực.', confirm: 'Trả tên về từng hũ', lines: [
      line('Lilia', 'Hũ của tôi có vết vá chỗ tai. Hũ của chị rạn ở đáy. Nhờ vết rạn ấy mà ngày nào mùi cà phê cũng lọt một chút ra cửa.'),
      line('Cà Phê Dạ Vũ', 'Tôi nghe mùi mà cứ nghĩ có ai mới pha. Có lẽ tôi vẫn chọn làm người giữ cửa vì mỗi sáng tới đây tôi lại được nghe cha ho một tiếng trước khi nhóm bếp.'),
      line('Lilia', 'Ta để riêng hũ của những người chưa đồng ý mở. Chị tự mở hũ của chị trước. Hãy đọc dòng chữ ở đáy hũ; người đã viết nó biết cách đi qua ấn.'),
    ] },
  },
  ruins: {
    search: { x: 182, y: 220, title: 'Bàn người lập kho', objective: 'Đọc nhật ký của người chế tạo cỗ máy.', confirm: 'Mang trang nhật ký đến tủ nhận', lines: [
      line('Nhật ký người lập kho', 'Năm nước dâng, chúng tôi chỉ còn gạo, vài cái hũ và câu chuyện về những mái nhà dưới sông. Chúng tôi định giữ các câu chuyện để trẻ con biết mình đã lớn lên từ đâu.'),
      line('Nhật ký người lập kho', 'Cỗ máy đòi bỏ phần đau thì mới chứa được nhiều hơn. Lúc ấy tôi đã ký. Tôi tưởng nhớ được toa thuốc là đủ, rồi một sáng nhìn tên thầy thuốc và chẳng còn biết vì sao mình muốn gọi ông là cha.'),
      line('Nhật ký người lập kho', 'Khi kho đầy, cỗ máy tự nối vào Vạn Vị Chi Tâm để tìm chỗ cất thêm. Ta chờ tới nhật thực mới thử ngắt dây, lúc cả làng ngừng làm bếp. Chi Tâm đã vỡ ngay giây phút ta tách mạch.'),
      line('Lilia', 'Hóa ra người viết vẫn quay lại để mở cửa. Trang này có danh sách các ngăn được đánh dấu trả trực tiếp. Mang nó qua tủ nhận; ta sẽ xếp chúng theo tên người.'),
    ] },
    help: { x: 277, y: 119, title: 'Tủ nhận ký ức', objective: 'Xếp những món đã được tự nguyện trao vào tủ nhận.', confirm: 'Đặt đủ sáu ký ức bên lõi', lines: [
      line('Bún Bò Hỏa Linh', 'Canh thảo mộc đặt cạnh chiếc vá. Bát nước dùng còn thơm hoa hồi. Có cả bánh chia hai, ấm trà và hũ cà phê. Lần đầu tiên tôi nghe mấy món này cùng sôi một lúc.'),
      line('Lilia', 'Ta đặt món của mình lên trước. Người gửi muốn nhận thì tới mâm; người chưa muốn nhận có thể lấy lại hũ lúc khác. Để cửa mở cho cả hai.'),
      line('Thực Thể Vô Vị', 'Tôi nhận ra các tên này. Tôi từng giữ phần ký ức đau nhất ở ngăn nhỏ nhất để chúng khỏi làm phiền ai. Nếu mở, các người có chịu ở lại khi người bên cạnh nhớ chuyện buồn không?'),
      line('Lilia', 'Có. Hãy cho ta đọc hồ sơ cuối cạnh mâm. Sau đó tôi muốn chính anh chọn chỗ ngồi của mình.'),
    ] },
  },
};
