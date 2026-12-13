(() => {
  const section = document.getElementById('careerTimeline');
  const source = section?.querySelector('.career-tree');
  if (!source) return;
  const bootstrap=section.querySelector('#careerBootstrapV1');
  const bootstrapText=bootstrap?.querySelector('.cv-bootstrap-status'),bootstrapRetry=bootstrap?.querySelector('.cv-bootstrap-retry');
  source.hidden=true;source.setAttribute('aria-hidden','true');source.inert=true;
  let controller, preparing=false, prepared=false, online=false, needsRefresh=false;
  const active=()=>section.classList.contains('active');
  function showBootstrap(message,failed=false){
    if(!bootstrap)return;
    bootstrap.hidden=false;bootstrapText.textContent=message;bootstrapRetry.hidden=!failed;
  }
  function rebuild(){
    if(!active())return;
    const previous=controller,view=previous?.captureView();
    try{
      const next=mount(previous,view);
      controller=next;needsRefresh=false;
      previous?.destroy();
      if(bootstrap)bootstrap.hidden=true;
      next.setSyncStatus(online?'':'최신 기록을 확인하지 못했습니다. 기본 기록을 표시합니다.');
    }catch(error){
      console.error('Career timeline rendering failed',error);
      needsRefresh=true;
      if(previous){previous.resize();previous.setSyncStatus('타임라인 화면 갱신에 실패했습니다.')}
      else showBootstrap('타임라인 화면을 준비하지 못했습니다.',true);
    }
  }
  async function prepare(){
    if(preparing)return;
    preparing=true;
    if(controller)controller.setSyncStatus('최신 기록 확인 중',true);
    else showBootstrap('기록을 불러오는 중');
    try{online=window.mwsCareerEditor?await window.mwsCareerEditor.prepare():false}
    catch(error){online=false;console.warn('Career timeline preparation failed',error)}
    finally{prepared=true;preparing=false;needsRefresh=true;if(active())rebuild()}
  }
  function retry(){
    if(preparing)return;
    if(!online)void prepare();
    else rebuild();
  }
  bootstrapRetry?.addEventListener('click',retry);
  const activation=()=>{
    if(!active()){controller?.suspend();return}
    if(preparing){controller?.resize();return}
    if(!prepared){void prepare();return}
    if(!controller||needsRefresh)rebuild();
    else controller.resize();
  };
  section.addEventListener('career-timeline-updated',()=>{needsRefresh=true;if(active())rebuild()});
  new MutationObserver(activation).observe(section,{attributes:true,attributeFilter:['class']});
  activation();

  function mount(previous,view) {
    const aliases = [
      [/릴동파/, '릴파 버츄얼 동계 스포츠 대회'],
      [/WBD/, '왁야대 VR챗 왁타버스 야구 대회 왁타버스야구 50텍사스 50택사스 타격코치'],
      [/왁타버스 체육대회/, '왁체대'], [/버츄얼 육상/, '버육대'],
      [/버츄얼 파이터|버복대/, '버복대 버츄얼 파이터 굳가대표 한국 대표 VR 복싱'],
      [/VR챗 축구 대전/, '브축대 VR 축구 VRChat 축구'],
      [/그란투리스모 7/, 'F1 챔스 데이토나 그란투리스모7'],
      [/릴파 버추얼 복싱/, '릴복대'], [/상황극 콘테스트/, '상컨'],
      [/와우 포에버/, 'WOW 월드 오브 워크래프트 와포'],
      [/배그/, 'PUBG 배틀그라운드'], [/배틀크러쉬/, '배틀크러시'],
      [/파블로프/, 'Pavlov'], [/레귤러원/, 'Regular One'],
      [/A Day with|Pocky.*MaWang/, '마왕 VRChat 360도 유튜브 영상'],
      [/Find the MaWang Hamster/, '마왕 햄스터 찾기 유튜브 영상'],
      [/재활센터|브산동/, '센터장']
    ];
    // Display-only editorial labels. The source dates, facts and tags stay in index.html.
    const presentation = {
      '그란투리스모 7':['데이토나 개인 1위','와크-무런 · 팀 신짱게이밍','그란투리스모 7 데이토나 1위'],
      '신호등':['총감독 · 몸연기','아이네 뮤직비디오','신호등 총감독'],
      '제8회 상황극 콘테스트':['현수 역 몸연기','낙화','낙화 몸연기','작품 대상 · 연기대상 · 명장면상'],
      '에고시의 검':['몸연기','단편영화 콘테스트','에고시의 검 몸연기'],
      '그냥 살아!':['팀 감독 · 최종 2위','고멤가요제 · 김피탕&짬뽕','그냥 살아! 감독','뮤직비디오 500만 조회 이상'],
      '제9회 상황극 콘테스트':['두 작품 몸연기','실종 · 신형식 역 / PUNK: Shutdown · 레브 역','실종 · PUNK 몸연기'],
      '버츄얼 파이터':['굳가대표 선출','버복대 · 한일 VR 복싱 한국 대표','버복대 굳가대표 선출'],
      '왁타버스 배그 대잔치':['듀오 라운드 우승','마다옴과 듀오','배그 대잔치 라운드 우승'],
      'VR챗 축구 대전':['팀 준우승','브축대 · 별 부수는 마단 팀장','브축대 팀 준우승'],
      '왁타버스 래프팅 대회':['대회 참가','마피아지 팀','래프팅 대회 참가'],
      '왁타버스 사이클 대회':['예선 전체 기록 7위','트위치 버튜버 전형','사이클 대회 예선 기록 7위'],
      '왁타버스 배그 삼국지':['개인 종합 3위','','배그 삼국지 개인 3위'],
      '나만 아니면 돼':['암벽등반 대결 1위','','나만 아니면 돼 1위'],
      '왁타버스 배틀크러쉬':['팀 종합 우승','현지인즈','배틀크러쉬 팀 종합 우승','최초 하드캐리 상 · 최다 하드캐리 상'],
      'VRChat 촉각슈트 동아리':['교관','7월 21일 · 주르르 주최 모임','촉각슈트 동아리 교관'],
      '왁타버스 체육대회':['팀 종합 우승','버스터콜','왁체대 종합 우승','개인 공동 1위 · 권총 사격·조정 금메달 · 클레이 사격 은메달'],
      '2024 마왕 재활센터':['정기 VR 운동 콘텐츠 시작','','마왕 재활센터 운영 시작'],
      '왁타버스 배그 티어게임':['5라운드 우승 · 1.5티어','제2회 대회 · 최종 18점','배그 티어게임 라운드 우승'],
      '왁이큐':['대회 참가','사형선고 팀','왁이큐 참가'],
      '제1회 버츄페 어워드':['올해의 섹시상 공동 수상','VRChat 버추얼 연말 페스티벌','버츄페 섹시상 공동 수상'],
      '2024 SOOP 스트리머 대상':['신인상 수상','','SOOP 신인상'],
      '제1회 릴동파':['팀 종합 우승','죠뗌므','릴동파 종합 우승','개인 공동 1위 · 봅슬레이·눈덩이 금 · 바이애슬론 은 · 본선 최다 진출상·개인 메달 1위상'],
      'WBD 왁타버스 야구 대회':['4강 · 투타 겸업','로얄 버팔로즈 · 선발투수 겸 2번 타자','WBD 4강','팀 1순위 지명 · 4강 경기 중 타율 .833'],
      '제6회 처니랜드 소대전투':['HONOR 진영 승리','배틀그라운드 · 저격병 참가','처니랜드 HONOR 승리'],
      '마인크래프트 지독서버':['다이아몬드 채집 3위','','지독서버 채집 3위'],
      'VR 비키니 비치발리볼 대회':['팀 우승','마다옴·예다·양도끼','VR 비치발리볼 팀 우승'],
      '2025 마왕 재활센터':['VRChat 전용 맵 개장','','재활센터 전용 맵 개장'],
      '버츄얼 육상 선수권 대회':['은메달 2 · 동메달 1','악성코드 팀','버육대 메달 3개','스카이다이빙·자동차 은메달 · 권총 사격 동메달'],
      '지육대':['털즈란 팀 코치','버추얼 체육대회 크루대전','지육대 털즈란 코치'],
      '아르마 3 랜덤 가챠 고지전':['퍼스트 킬 상 수상','한결을 잡아 수상','아르마 3 퍼스트 킬 상'],
      '릴파 버추얼 복싱 대회':['우승팀 코치','천양 팀','릴복대 우승팀 코치'],
      '2025 SOOP 스트리머 대상':['올해의 스트리머 수상','','SOOP 올해의 스트리머'],
      '천타버스 대 털즈란 VR 야구전':['4일간 선수 훈련 지원','털즈란 팀 코치','VR 야구전 털즈란 코치'],
      '레귤러원 F1 시즌 2':['팀 종합 우승','킥자우버','레귤러원 팀 우승','개인 4위'],
      '제2회 릴동파':['봅슬레이 은메달','꼭따라이 팀 · 2월 - 3월','릴동파 2 봅슬레이 은메달'],
      '파블로프 VR 대전쟁':['대회 주최','','파블로프 VR 대전쟁 주최'],
      '릴동파 배그 대회':['스쿼드 1라운드 우승','','릴동파 배그 라운드 우승'],
      '제3회 버종리 VR 겟투워크':['대회 1위','','버종리 VR 겟투워크 1위'],
      '브산동':['VR산책 동아리 운영','재활센터 개편','브산동 운영'],
      '이터널 리턴 「이리야 어서와」':['MVP','코렛트 선정','이터널 리턴 MVP'],
      'STALZONE 크루대전':['팀 준우승','환승센터','STALZONE 팀 준우승'],
      '제2회 파블로프 VR 대전쟁':['대회 주최','','파블로프 VR 대전쟁 2 주최'],
      'SBO 야구 대회':['포수 출전 · 타율 .400','무파 자이언츠','SBO 포수 출전','10월 23일 3타수 2안타 · 결승타'],
      '와우 포에버':['전사 1위','당시 방송 제목 기준','와우 포에버 전사 1위']
    };
    // Explicit, editorially verified outcomes. An outcome belongs to its event, not
    // a second timeline record; do not create a branch from a bare attendance label.
    const outcomes={
      'A Day with MaWang':[['gold','2,287만 조회 이상','유튜브 공개 조회수 확인']],
      'A Day with Devil MaWang':[['gold','약 1,273만 조회','2026년 11월 19일 기준']],
      "A Day with MaWang's":[['gold','약 381만 조회','2026년 11월 19일 기준']],
      "Today Is Pocky's Day with Kokoa MaWang":[['gold','약 293만 조회','2026년 11월 19일 기준']],
      'A Day with MaWang 2':[['gold','약 246만 조회','2026년 11월 19일 기준']],
      'Find the MaWang Hamster!!':[['gold','약 157만 조회','2026년 11월 19일 기준']],
      'VRChat 360도 생방송':[['role','360도 생방송 첫 구현','마왕 VRChat 방송 기술']],
      '그란투리스모 7':[['gold','데이토나 개인 1위','와크-무런 4강'],['bronze','팀 3위','신짱게이밍']],
      '제8회 상황극 콘테스트':[['gold','작품 대상','낙화 · 공동 제작진'],['gold','연기대상 · 명장면상','작품 수상']],
      '그냥 살아!':[['silver','최종 2위','김피탕&짬뽕'],['gold','500만 조회 이상','뮤직비디오']],
      '버츄얼 파이터':[['gold','굳가대표 선출','한일전 한국 대표']],
      '왁타버스 배그 대잔치':[['gold','듀오 라운드 우승','마다옴과 듀오']],
      'VR챗 축구 대전':[['silver','팀 준우승','별 부수는 마단 팀장']],
      '왁타버스 배그 삼국지':[['bronze','개인 종합 3위','전체 참가자'],['gold','버튜버 개인 1위','트위치 버튜버 전형']],
      '나만 아니면 돼':[['gold','개인 1위','53분 완등']],
      '왁타버스 배틀크러쉬':[['gold','팀 종합 우승','현지인즈'],['gold','하드캐리 2관왕','최초 · 최다 하드캐리 상']],
      '파티 애니멀즈':[['gold','팀 대결 승리','천양 팀 · 4 대 4']],
      '에휴 마라톤':[['role','야수의 심장','지뢰밭 선두권 질주']],
      '왁타버스 해상전쟁':[['gold','라운드 MVP','일부 라운드 최다 킬']],
      '왁타버스 체육대회':[['gold','팀 종합 우승','버스터콜 · 개인 공동 1위'],['gold','금메달 2개','권총 사격 · 조정'],['silver','은메달 1개','클레이 사격']],
      '좀보이드 팀 탈출 CK':[['gold','팀 탈출 미션 성공','6인 팀']],
      '왁타버스 배그 티어게임':[['gold','5라운드 우승','제2회 티어게임'],['role','1.5티어','최종 18점']],
      '왁타버스 VS 크래프톤':[['role','마왕밸','팀 편성 밸런스 기준']],
      '제1회 버츄페 어워드':[['gold','올해의 섹시상','공동 수상']],
      '2024 SOOP 스트리머 대상':[['gold','신인상','SOOP 스트리머 대상']],
      '제1회 릴동파':[['gold','팀 종합 우승','죠뗌므 · 개인 공동 1위'],['gold','금메달 2개','봅슬레이 · 눈덩이 굴리기'],['silver','은메달 1개','바이애슬론'],['gold','특별상 2개','본선 최다 진출 · 개인 메달 1위']],
      'WBD 왁타버스 야구 대회':[['role','4강 진출','로얄 버팔로즈 · 팀 1순위 지명'],['gold','타율 .833','4강 경기 기준']],
      '제6회 처니랜드 소대전투':[['gold','HONOR 진영 승리','3 대 2']],
      '마인크래프트 지독서버':[['bronze','채집 부문 3위','다이아몬드 100,986개']],
      'VR 비키니 비치발리볼 대회':[['gold','팀 우승','마다옴 · 예다 · 양도끼']],
      '고세구 스트리트파이터 6':[['silver','팀 준우승','나솜 팀']],
      '버츄얼 육상 선수권 대회':[['silver','은메달 2개','스카이다이빙 · 카레이싱'],['bronze','동메달 1개','권총 사격']],
      '아르마 3 랜덤 가챠 고지전':[['gold','퍼스트 킬 상','한결 저격'],['bronze','공동 3위','8킬']],
      '릴파 버추얼 복싱 대회':[['gold','우승팀 코치','천양 팀'],['gold','지도 선수 무패 MVP','빈스']],
      '2025 SOOP 스트리머 대상':[['gold','올해의 스트리머','SOOP 스트리머 대상']],
      '레귤러원 F1 시즌 2':[['gold','팀 종합 우승','킥자우버'],['role','개인 4위','F1 25 레이싱']],
      '제2회 릴동파':[['silver','봅슬레이 은메달','꼭따라이 팀'],['bronze','팀 종합 3위','금 1 · 은 1 · 동 1']],
      '릴동파 배그 대회':[['gold','스쿼드 1라운드 우승','고여름 · 한아밍 · 히츠메']],
      '제3회 버종리 VR 겟투워크':[['gold','대회 1위','제한시간 내 최고 높이']],
      '이터널 리턴 「이리야 어서와」':[['gold','MVP','코렛트 선정']],
      'STALZONE 크루대전':[['silver','팀 준우승','환승센터']],
      'SBO 야구 대회':[['gold','결승타','10월 23일 · 3타수 2안타, 1타점']],
      '와우 포에버':[['gold','전사 1위','당시 방송 제목 기준']],
      '와우 포에버 천골마':[['gold','첫 스트리머 천골마','공지 기준']],
      '와우 포에버 만렙 분노 전사':[['gold','길드 최초 만렙 분노 전사','같이와포하자']],
      '와우 포에버 성검 원정대':[['gold','달렌드의 성검 획득','원정대 공동 성과']],
      '40인 던전 오닉시아 클리어':[['gold','40인 던전 클리어','12월 11일']],
      '10인 던전 지하 심굴 클리어':[['gold','10인 던전 클리어','12월 12일']]
    };
    // One verified game/platform image per recorded event; event-specific stills
    // take precedence over the platform cover. No guessed games for legacy rows.
    const steam=id=>'https://store.steampowered.com/app/'+id+'/';
    const video=id=>'https://www.youtube.com/watch?v='+id;
    const art={
      vrchat:['VRChat',steam(438100)],
      pubg:['배틀그라운드',steam(578080)],
      pavlov:['Pavlov VR',steam(555160)],
      arma3:['Arma 3',steam(107410)],
      eternal:['이터널 리턴',steam(1049590)],
      climbing:['A Difficult Game About Climbing',steam(2497920)],
      battlecrush:['배틀크러쉬',steam(2287920)],
      stalzone:['STALZONE / STALCRAFT X',steam(1818450)],
      gt7:['Gran Turismo 7','https://www.playstation.com/en-us/games/gran-turismo-7/'],
      minecraft:['Minecraft','https://www.minecraft.net/en-us/about-minecraft'],
      alive:['그냥 살아! · VRChat',video('K8WC6uWyC9I')],
      cycle:['사이클 대회 · VRChat',video('vP_TFkWnagI')],
      sports:['왁체대 · VRChat',video('FDe1jMQ94KQ')],
      award2024:['2024 SOOP 스트리머 대상','https://isplus.com/article/view/isp202412290086'],
      award2025:['2025 SOOP 스트리머 대상',video('GTGMfzUngV8')],
      wow:['WoW Forever','assets/announcements/20261121-warrior.webp'],
      wowmount:['WoW Forever · 천골마','assets/announcements/20261121-mount.webp'],
      wowwarrior:['WoW Forever · 전사','assets/announcements/20261121-warrior.webp'],
      wowsword:['WoW Forever · 성검 원정대','assets/announcements/20261121-expedition.webp'],
      wowonyxia:['WoW Forever · 오닉시아'],
      wowdeep:['WoW Forever · 지하 심굴'],
      wowfinale:['와우 포에버 -완-'],
      f1:['F1 25',steam(3059520)]
    };
    const recordArt={
      '왁타버스 해상전쟁':'minecraft','SOOP OPEN 이터널 리턴':'eternal','그란투리스모 7':'gt7','신호등':'vrchat','제8회 상황극 콘테스트':'vrchat','에고시의 검':'vrchat',
      '그냥 살아!':'alive','제9회 상황극 콘테스트':'vrchat','버츄얼 파이터':'vrchat','VR챗 축구 대전':'vrchat','왁타버스 래프팅 대회':'vrchat',
      '왁타버스 사이클 대회':'cycle','나만 아니면 돼':'climbing','왁타버스 배틀크러쉬':'battlecrush','VRChat 촉각슈트 동아리':'vrchat',
      '왁타버스 체육대회':'sports','마왕 재활센터':'vrchat','왁이큐':'vrchat','제1회 버츄페 어워드':'vrchat','제1회 릴동파':'vrchat',
      'WBD 왁타버스 야구 대회':'vrchat','제6회 처니랜드 소대전투':'pubg','마인크래프트 지독서버':'minecraft','VR 비키니 비치발리볼 대회':'vrchat',
      '버츄얼 육상 선수권 대회':'vrchat','지육대':'vrchat','아르마 3 랜덤 가챠 고지전':'arma3','릴파 버추얼 복싱 대회':'vrchat',
      '2024 SOOP 스트리머 대상':'award2024','2025 SOOP 스트리머 대상':'award2025','천타버스 대 털즈란 VR 야구전':'vrchat','레귤러원 F1 시즌 2':'f1','제2회 릴동파':'vrchat',
      '제3회 버종리 VR 겟투워크':'vrchat','브산동':'vrchat','이터널 리턴 「이리야 어서와」':'eternal','STALZONE 크루대전':'stalzone',
      'SBO 야구 대회':'vrchat','와우 포에버':'wow'
    };
    Object.assign(art,{zomboid:['Project Zomboid'],rust:['Rust'],party:['Party Animals'],assetto:['Assetto Corsa'],sf6:['Street Fighter 6'],delta:['Delta Force'],civ6:['문명 VI'],terraria:['Terraria']});
    Object.assign(recordArt,{'러스트 스트리머 서버':'rust','파티 애니멀즈':'party','아세토 코르사 고갯길 대회':'assetto','고세구 스트리트파이터 6':'sf6','델타포스 20 대 20':'delta','문명 6 멀티 대회':'civ6','테라리아 마왕의 놀이터':'terraria'});
    const artFor=r=>r.artKey||recordArt[r.year+' '+r.name]||recordArt[r.name]||(/배그/.test(r.name)?'pubg':/파블로프/.test(r.name)?'pavlov':r.tags?.includes('프로젝트 좀보이드')?'zomboid':null);
    // Curated record-specific media and links. Platform badges are not historical photographs.
    const recordReferences={
  "마왕 유튜브 채널": {
    "label": "마왕 유튜브 · 대표 영상",
    "style": "youtube",
    "links": [
      [
        "공식 유튜브 채널",
        "https://www.youtube.com/channel/UCNpcMizRJ73OJm48LszuytQ"
      ]
    ],
    "image": "https://i.ytimg.com/vi/oP565EZ4Mwo/hqdefault.jpg"
  },
  "마왕 팬카페": {
    "label": "마왕 성 · 공식 팬카페 배너",
    "style": "cafe",
    "image": "assets/career-media/mawang-fancafe-banner.webp",
    "links": [
      [
        "공식 팬카페",
        "https://cafe.naver.com/mawangvr"
      ]
    ]
  },
  "아프리카TV 베스트 BJ": {
    "label": "SOOP",
    "style": "soop",
    "links": [
      [
        "마왕 공식 방송국",
        "https://www.sooplive.com/station/mawang0216"
      ]
    ]
  },
  "마왕 첫 공식 굿즈": {
    "label": "개백수티 · 실제 구매 사진",
    "style": "goods",
    "links": [
      [
        "공식 마플샵",
        "https://all.marpple.shop/kr/mawang0216"
      ]
    ],
    "image": "https://common.image.cf.marpple.co/files/u_4599678/2024/8/original/8042575359f739a1c71ab0ee546a592fd1d8a0ca1.jpg?f=webp&q=100&w=684"
  },
  "마왕 공식 굿즈 출시": {
    "label": "개백수티 Ver.2 · MD",
    "style": "goods",
    "image": "https://fantompick.com/web/product/small/202603/8d0428db248c6128dceab26664a02cf9.png",
    "links": [
      [
        "공식 굿즈 출시 소식",
        "https://parable-asia.com/%EB%A7%88%EC%99%95-official-md-%EC%98%A4%ED%94%88/"
      ]
    ]
  },
  "워독스 한국 서버": {
    "label": "WARDOGS",
    "style": "wardogs",
    "image": "https://bulkhead.sfo3.cdn.digitaloceanspaces.com/3a28ff2c11f9c422b686ef498d003e50.png",
    "links": []
  },
  "환승센터": {
    "label": "환승센터 · SOOP 단체 배너",
    "style": "crew",
    "image": "data:image/webp;base64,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",
    "links": [
      [
        "SOOP 환승센터",
        "https://www.sooplive.com/search?szLocation=station&szSearchType=total&szKeyword=%ED%99%98%EC%8A%B9%EC%84%BC%ED%84%B0&szStype=di&szActype=input_field"
      ]
    ]
  }
};
    const descriptions={
      '그란투리스모 7':'2022년 4월 2일, 레이싱 게임 그란투리스모 7의 와크-무런 대회 4강에 Team 신짱게이밍 소속으로 출전했다. 데이토나 코스에서 개인 1위를 기록했고, 팀은 최종 3위에 올랐다.',
      '신호등':'아이네의 이무진 신호등 커버 뮤직비디오 제작에 총감독으로 참여했다. VRChat을 활용해 뮤직비디오의 연출과 아바타 제작, 카메라, 몸연기를 맡았다.',
      '제8회 상황극 콘테스트':'VRChat 상황극 작품 낙화에 현수 역 몸연기로 참여했다. 작품은 대상, 연기대상, 명장면상을 받았고 마왕은 감초상 후보로 올랐다.',
      '에고시의 검':'VRChat을 활용한 단편영화 콘테스트 출품작 에고시의 검에서 캐릭터의 움직임을 몸연기로 표현했다.',
      '그냥 살아!':'고멤가요제 참가팀 김피탕&짬뽕의 곡 그냥 살아!에서 감독을 맡았다. VRChat으로 제작한 뮤직비디오와 함께 최종 2위를 기록했으며, 뮤직비디오는 500만 회 이상 재생되었다.',
      '제9회 상황극 콘테스트':'VRChat으로 제작된 두 상황극 작품에 몸연기로 참여했다. 실종에서는 신형식 역을, PUNK: Shutdown에서는 레브 역을 맡았다.',
      '버츄얼 파이터':'우왁굳이 주최한 VRChat 복싱 대회다. 6월 2일 국가대표 선발전을 통해 굳가대표로 선발되어, 6월 4일 한일 이벤트전에서 한국 팀 대표로 출전했다.',
      '왁타버스 배그 대잔치':'배틀그라운드 대회에서 마다옴과 듀오를 이루어 출전했고 한 라운드에서 우승했다.',
      'VR챗 축구 대전':'VRChat에서 풀트래킹으로 직접 공을 차는 축구 대회다. 별 부수는 마단을 이끄는 팀장으로 7월 16~17일 출전해 팀 준우승을 기록했다.',
      '왁타버스 래프팅 대회':'VRChat 래프팅 대회에 마피아지 팀 소속으로 참가했다.',
      '왁타버스 사이클 대회':'2월 17일 우왁굳이 주최한 VRChat 사이클 대회 예선 1조에 참가했다. 조별 순위는 3위였고 전체 예선 기록으로는 7위에 해당했다. 대회 본선 진출 성적이 아닌 예선 기록이다.',
      '왁타버스 배그 삼국지':'2월 25일 우왁굳 주최 대회에 트위치 버튜버 전형으로 출전했다. 6경기 합산 데미지와 킬 순위 각각 3위, 헤드샷 2위를 기록해 전체 개인 종합 3위, 트위치 버튜버 내 개인 기록 1위에 올랐다.',
      '나만 아니면 돼':'3월 13일 우왁굳이 주최한 암벽등반 게임 A Difficult Game About Climbing 대결에서 53분 만에 정상에 도달해 1위에 올랐다.',
      '왁타버스 배틀크러쉬':'3월 24일 대월향, 피아노캣과 현지인즈 팀으로 출전했다. 10라운드 중 9라운드가 끝났을 때 이미 종합 우승을 확정했으며, 마왕은 최초 하드캐리 상과 최다 하드캐리 상도 수상했다.',
      'VRChat 촉각슈트 동아리':'7월 21일 주르르가 주최한 VRChat 촉각슈트 동아리에서 교관을 맡아 슈트의 촉각 기능을 활용한 유격훈련을 지도했다.',
      'VR 체력장':'7월 25일 양도끼가 2024 파리 올림픽을 기념해 기획한 VR 체력장에 참가했다. 플랭크 등 실제 운동 동작을 VRChat에서 수행하며 체력을 겨루는 행사였다.',
      'VR 멀미 극복 투어':'2월 15일 사이클 대회를 준비하는 VR 초보 방송인들을 대상으로 가상 공간에서 움직이는 요령과 적응을 도왔다. 마다옴이 부교관으로 함께했고 모구구, 미르, 빈스9, 새라새라, 설채이, 이주인, 핑코 등이 참가했다.',
      '왁타버스 해상전쟁':'4월 28일 우왁굳이 주최한 마인크래프트 해상전쟁에서 중간계 팀 별동대로 활약했다. 일부 라운드에서 최다 킬을 올려 MVP에 올랐으며 구슬요, 천양, 캔인데요와 함께 팀의 주요 전력으로 활동했다.',
      '왁타버스 체육대회':'7월 27~30일 우왁굳 주최 VRChat 체육대회에서 버스터콜 소속으로 권총 사격, 100m 달리기, 클레이 사격, 조정에 출전했다. 권총 사격 결선 252점으로 금메달, 클레이 사격 결승 14점으로 은메달, 단체 조정에서 금메달을 획득했다. 빙밍과 개인 메달 공동 1위에 올라 버스터콜의 17점 종합 우승에 기여했다.',
      '2024 마왕 재활센터':'2024년 9월 5일 방송인들과 VRChat에서 매일 약 한 시간 운동하는 정기 콘텐츠를 시작했다. 9월 13일 참가자 의견을 모아 마왕 재활센터라는 명칭을 정했다.',
      '왁타버스 배그 티어게임':'제2회 배틀그라운드 티어게임의 5라운드에서 최후의 생존자가 됐다. 킬과 생존 순위를 합산한 최종 점수는 18점으로 1.5티어에 배정됐다.',
      '왁이큐':'VRChat에서 진행된 왁이큐 배구 대회에 사형선고 팀 소속으로 참가했다.',
      '제1회 버츄페 어워드':'VRChat에서 열린 버추얼 연말 페스티벌의 첫 어워드에서 올해의 섹시상을 공동 수상했다.',
      '2024 SOOP 스트리머 대상':'2024년 12월 28일 열린 SOOP 스트리머 대상 시상식에서 신인상을 수상했다.',
      '제1회 릴동파':'릴파가 주최한 VRChat 동계 스포츠 대회에 죠뗌므 소속으로 출전해 팀 종합 우승을 차지했다. 봅슬레이와 눈덩이 종목에서 금메달, 바이애슬론에서 은메달을 획득해 개인 공동 1위를 기록했다. 본선 최다 진출상과 개인 메달 1위상도 받았다. 앞선 왁타버스 체육대회에 이어 두 대회에서 연속으로 팀 종합 우승을 경험했다.',
      'WBD 왁타버스 야구 대회':'3월 11일 비즈니스킴 감독에게 로얄 버팔로즈 1순위로 지명되어 선발투수와 2번 타자를 겸했다. 8강에서 하야꾸를 상대로 승부치기 3 대 1 승리를 거두어 4강에 진출했다. 4강에서는 우왁굳 감독의 50택사스와 맞붙어 팀이 2 대 5로 패했지만, 마왕은 해당 경기 타율 .833을 기록했다. 자신의 팀이 탈락한 뒤 결승에 진출한 상대팀 50택사스 선수들의 타격 연습까지 도와주었다. 공식 코치 선임이나 마왕 개인의 준우승으로 기록하지 않는다.',
      '제6회 처니랜드 소대전투':'4월 18일 천양이 주최한 배틀그라운드 소대전투에 뽀린걸의 HONOR 진영 7소대 저격병으로 출전했다. 한아련, 김쿼카, 카푸와 소대를 이루었고 진영 대결에서 3 대 2로 승리했다.',
      '마인크래프트 지독서버':'5월 27~31일 VLYZ 주최 마인크래프트 자원 채집 콘텐츠에서 다이아몬드 목표량을 이틀 만에 달성했다. 최종 100,986개를 모아 다이아몬드 채집 부문 3위를 기록하고 부문 상품을 받았다.',
      'VR 비키니 비치발리볼 대회':'VR 비치발리볼 대회에서 마다옴, 예다, 양도끼와 함께 팀을 이루어 우승했다.',
      '2025 마왕 재활센터':'정기 VR 운동 프로그램을 위한 전용 맵을 찰리씨에게 의뢰해 제작하고 9월 12일 공식 개장했다. 참가 방송인들이 VR 스포츠 대회를 준비할 수 있는 훈련 공간으로 활용됐다.',
      '버츄얼 육상 선수권 대회':'9월 19~21일 고세구와 김계란 등이 주최한 VRChat 종합 스포츠 대회에 악어 감독의 악성코드 팀으로 출전했다. 스카이다이빙과 카레이싱에서 은메달, 권총 사격 결선 242점으로 동메달을 획득해 총 세 개의 개인 메달을 기록했다.',
      '지육대':'지피티가 기존 버육대 VRChat 경기 맵을 활용해 개최한 버추얼 체육대회 크루대전이다. 사격·수영·양궁 등으로 겨룬 6개 크루 중 털즈란의 코치를 맡아 선수들의 준비를 도왔다. 마왕의 기여는 지도 경력이며, 지력사무소가 종합 우승한 대회다.',
      '아르마 3 랜덤 가챠 고지전':'10월 30일 우왁굳이 주최한 Arma 3 전술 전투에서 천양 팀 저격수로 배정됐다. 마다옴과 함께 활약해 8킬로 공동 3위를 기록했고, 한결을 첫 번째 유효 저격으로 제압해 퍼스트 킬 상과 상금 10만 원을 수상했다.',
      '릴파 버추얼 복싱 대회':'11월 22~23일 릴파가 주최한 VRChat 복싱 대회에서 천양의 초빙을 받아 유시노 리냐와 공동 코치로 참여했다. 드래프트에서 선수 선발을 지원하고 빈스, 하치, 뽀린걸 등의 훈련을 도왔다. 그 결과 빈스가 무패 MVP를 차지했고 천양 팀이 대회 우승을 거머쥐었다.',
      '2025 SOOP 스트리머 대상':'2025 SOOP 스트리머 대상 시상식에서 올해의 스트리머로 선정되어 수상했다.',
      '천타버스 대 털즈란 VR 야구전':'2026년 1월 10일 열린 두 크루의 VRChat 야구 대항전을 앞두고 털즈란 코치로 4일간 선수 훈련을 도왔다.',
      '레귤러원 F1 시즌 2':'2월 14~15일 본선이 열린 천양 주최 F1 25 레이싱 대회에서 재수피기와 킥자우버 팀으로 출전했다. 개인 4위의 안정적인 주행으로 팀 종합 1위를 차지했다.',
      '제2회 릴동파':'2월부터 3월에 걸쳐 열린 릴파의 두 번째 동계 스포츠 대회에 꼭따라이 팀으로 참가해 봅슬레이 종목에서 은메달을 획득했다. 왁체대, 제1회 릴동파, 버육대, 제2회 릴동파에서 획득한 개인 메달은 금 4개, 은 5개, 동 1개로 총 10개다.',
      '파블로프 VR 대전쟁':'VR 슈팅 게임 Pavlov를 사용하는 VR 대전쟁 콘텐츠를 주최했다.',
      '릴동파 배그 대회':'배틀그라운드 스쿼드 대회에 참가해 첫 번째 라운드에서 우승했다.',
      '제3회 버종리 VR 겟투워크':'VRChat의 겟투워크 맵을 활용한 제3회 버종리 대회에 참가해 1위를 차지했다.',
      '브산동':'기존 재활센터 콘텐츠를 VR 산책 동아리의 형태로 개편해 운영했다.',
      '이터널 리턴 「이리야 어서와」':'이터널 리턴 콘텐츠 이리야 어서와에 참여해 코렛트가 선정한 MVP로 뽑혔다.',
      'STALZONE 크루대전':'STALZONE 크루대전에 환승센터 팀 소속으로 참가해 팀 준우승을 차지했다.',
      '제2회 파블로프 VR 대전쟁':'Pavlov VR 대전쟁의 두 번째 대회를 주최했다.',
      'SBO 야구 대회':'무파 자이언츠의 포수로 출전했다. 10월 23일 경기에서 3타수 2안타, 1타점을 기록했고 결승타를 쳤다.',
      '와우 포에버':'월드 오브 워크래프트 와우 포에버를 플레이했다. 당시 방송 제목에 전사 1위라고 기록되어 있으며, 순위의 구체적인 집계 기준은 확인되지 않았다.',
      '왁타버스 최대 도움상':'왁타버스 활동에 기여한 공헌을 인정받아 최대 도움상을 받은 기록이다.',
      '이세계아이돌 VR 자문':'이세계아이돌 관련 VR 콘텐츠에 필요한 기술 지원 및 자문을 제공했다.',
      '다양한 VR 게임 플레이':'여러 해에 걸쳐 다양한 VR 게임을 플레이하고 관련 콘텐츠를 진행했다.',
      '파블로프 VR 대회 5회 운영':'Pavlov VR을 활용한 교육과 대회를 운영한 기록으로, 총 다섯 차례의 대회 운영 경력이 남아 있다.'
    };
    const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
    const rows = [];
    for (const group of source.querySelectorAll('.career-year')) {
      const year = group.dataset.year || group.querySelector('summary').textContent.replace('년','');
      for (const month of group.querySelectorAll('.career-month')) {
        for (const li of month.querySelectorAll('li')) {
          const name = li.querySelector('strong').textContent;
          const info = li.querySelector('p').textContent;
          const tags = [...li.querySelectorAll('.career-tags span')].map(el=>el.textContent);
          const originalServerNames=["러스트 스트리머 서버","악어의 놀이터 2","금마의 놀이터 시즌 1","금마의 놀이터 시즌 2","마인크래프트 지독서버","테라리아 마왕의 놀이터","워독스 한국 서버","와우 포에버","포켓꾸 마인크래프트 서버","킴성태 Rust 시즌 3","마인크래프트 틈새서버","GTA 요양타운","GTA The Dead Zone","마인크래프트 오두막 서버","아봉 서버","천코이드 좀보이드 서버","퍼켓몬 - 퍼드 서버","아봉 서버 시즌 2","러스트 힐링 서버","좀보이드 금창서버","마인크래프트 레오펠 서버","GTA 여우도시","진보이드","감스트 돌발서버","맹든링","천벌 서버","밍챵 좀보이드 서버","GTA 고래시티","하이퍼드 네트워크"];
          if(originalServerNames.includes(li.dataset.originalName||name)){for(const tag of ['서버','대규모 서버'])if(!tags.includes(tag))tags.push(tag);}
          const date = month.querySelector('h3').textContent;
          const edited=li.dataset.careerEdited==='1',oldName=li.dataset.originalName||name,oldYear=li.dataset.originalYear||year;
          const [headline, context, caption, extra] = (!edited&&(presentation[year+' '+name] || presentation[name])) || [li.dataset.achievement || name,li.dataset.context||'',name,li.dataset.extra||''];
          const displayInfo=edited?info:(descriptions[year+' '+name]||descriptions[name]||info);
          const recordKey=li.dataset.careerKey,customImage=li.hasAttribute('data-career-image')?li.dataset.careerImage:null;
          const displayDate=li.dataset.careerDate?.length===10?Number(li.dataset.careerDate.slice(5,7))+'월 '+Number(li.dataset.careerDate.slice(8,10))+'일':date;
          const synonyms = aliases.filter(([re])=>re.test(name)).map(([,alias])=>alias);
          const artKey=li.dataset.art||recordArt[oldYear+' '+oldName]||recordArt[oldName];
          const media=art[artFor({year,name,artKey,tags})];
          const results=outcomes[oldYear+' '+oldName]||outcomes[oldName]||[];
          rows.push({id:rows.length,year,date,month:parseInt(date),name,info,tags,headline,context,caption,extra,artKey,results,recordKey,customImage,oldName,displayInfo,displayDate,
            terms:norm([year,date,name,info,headline,context,extra||'',...tags,caption,media?.[0]||'',...results.flatMap(([,label,detail])=>[label,detail]),...synonyms].join(' '))});
        }
      }
    }
    // Group cards are transient view models. Every source record remains separately rendered/editable.
    const sourceByKey=new Map(rows.filter(r=>r.recordKey).map(r=>[r.recordKey,r])),parentByChild=new Map(),groupRows=[];
    for(const g of window.mwsCareerEditor?.groups?.()||[]){
      const members=g.members.map(k=>sourceByKey.get(k)).filter(Boolean).sort((a,b)=>a.year.localeCompare(b.year)||a.month-b.month||a.id-b.id);
      if(members.length<2)continue;
      const first=members[0],last=members.at(-1),cover=sourceByKey.get(g.cover)||first;
      const range=first.year+'년 '+first.date+' ~ '+(first.year===last.year?'':last.year+'년 ')+last.date;
      const tags=[...new Set(members.flatMap(r=>r.tags))];
      const parent={...cover,id:g.id,recordKey:null,year:first.year,month:first.month,date:first.date,name:g.title,headline:members.length+'개 활동 및 성과',caption:g.title,context:range,displayDate:range,displayInfo:'개별 기록을 선택하면 기존 사진과 상세 설명을 확인할 수 있습니다.',extra:'',results:[],tags,groupMembers:members,oldName:'',terms:norm(g.title+' '+members.map(r=>r.terms).join(' '))};
      groupRows.push(parent);for(const r of members){parentByChild.set(r.id,parent);r.terms+=' '+norm(g.title)}
    }
    const displayRows=[];for(const r of rows){const parent=parentByChild.get(r.id);if(!parent)displayRows.push(r);else if(parent.groupMembers[0]===r)displayRows.push(parent)}
    const years = [...new Set(displayRows.map(r=>r.year))];
    const searchYears=[...new Set(rows.map(r=>r.year))];
    const dated = displayRows.filter(r=>Number.isFinite(r.month));
    const byYear = y=>displayRows.filter(r=>r.year===y);
    const reduced = ()=>window.mwsMotionReduced?.()??false;
    const node = (tag, cls, value) => {
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      if(value!=null)el.textContent=value;
      return el;
    };
    const button = (cls,label,action) => {
      const b=node('button',cls,label); b.type='button'; b.addEventListener('click',action); return b;
    };
    const panel=node('div','cv-panel');
    const bar=node('div','cv-bar');
    const barHost=node('div','cv-bar-host');barHost.append(bar);
    const toolbar=node('div','cv-toolbar');
    const info=node('div','cv-summary');
    // A single timeline rail owns the desktop heading from the first frame.
    // The shared page title no longer scrolls away to reveal a second toolbar.
    const timelineTitle=node('span','cv-summary-title','타임라인');info.append(timelineTitle);
    const count=node('strong','',rows.length+'개 기록');info.append(count);
    const searchBox=node('div','cv-searchbox');
    const query=node('input','cv-search');
    query.type='search'; query.placeholder='전체 기록 검색 · 서버, 우승, VR'; query.setAttribute('aria-label','전체 타임라인 검색');
    const toggle=button('cv-result-toggle','검색 결과',()=>{results.hidden=!results.hidden;toggle.setAttribute('aria-expanded',String(!results.hidden));});
    toggle.hidden=true; toggle.setAttribute('aria-expanded','false');
    const clear=button('cv-clear','검색 지우기',()=>clearSearch(true)); clear.hidden=true;
    const exportButton=button('cv-export','',()=>{
      const lines=matches().map(r=>{
        const date=r.year==='레거시'?'':r.year+'.'+String(r.month).padStart(2,'0')+'  ';
        const result=r.headline===r.name?'':r.headline;
        return date+r.name+(result&&result!==r.name?' - '+result:'')+(r.extra&&!r.extra.includes('미확인')?' · '+r.extra:'');
      });
      if(!lines.length)return;
      const url=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')+'\r\n'],{type:'text/plain;charset=utf-8'}));
      const link=document.createElement('a');
      link.href=url;link.download='마왕_업적_타임라인.txt';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    exportButton.title='현재 기록을 텍스트로 저장';
    exportButton.setAttribute('aria-label',exportButton.title);
    exportButton.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
    searchBox.append(query,toggle,clear,exportButton);
    toolbar.append(info,searchBox);
    const nav=node('nav','cv-overview'); nav.setAttribute('aria-label','전체 연도 위치');
    const results=node('div','cv-results'); results.hidden=true;
    results.setAttribute('aria-label','검색 결과');
    toolbar.insertBefore(nav,searchBox);bar.append(toolbar,results);
    const axis=node('div','cv-axis'); axis.setAttribute('role','region');axis.setAttribute('aria-label','연속 업적 타임라인');
    const legacy=node('section','cv-legacy'); legacy.setAttribute('aria-label','기타 기록');
    const empty=node('div','cv-empty','검색 결과가 없습니다.');empty.hidden=true;
    panel.id='careerAchievementsPanelV1';panel.setAttribute('role','region');panel.setAttribute('aria-label','업적 타임라인');
    const syncStatus=node('div','cv-sync-status');syncStatus.hidden=true;syncStatus.setAttribute('role','status');const syncText=node('span','');const retryButton=button('secondary','다시 시도',retry);syncStatus.append(syncText,retryButton);
    panel.append(barHost,syncStatus,empty,axis,legacy);

    const entries=new Map(), childEntries=new Map(), markers=new Map(), yearButtons=new Map(), anim=[], months=[];
    let raf=0, attached=false, searchOrigin=null, pendingOrigin=null, selected=null, scrollRoot=null;
    let dirty=true, snapNext=true, lastFrame=0, lastBrowsePosition=0, restoreFrame=0;
    const motion=new Map();
    const clamp=(v)=>Math.max(0,Math.min(1,v));
    const ease=v=>{v=clamp(v);return v*v*(3-2*v);};
    const getRoot=()=>{
      for(let el=panel.parentElement;el&&el!==document.body;el=el.parentElement){
        if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.clientHeight>0)return el;
      }
      return document.scrollingElement;
    };
    const scrollTop=()=>scrollRoot?.scrollTop||0;
    const setScroll=(top)=>{if(scrollRoot)scrollRoot.scrollTo({top,behavior:'instant'});};
    function tone(r){
      if(r.tags.includes('대규모 서버')||r.tags.includes('서버'))return 'server';
      const s=r.headline+' '+(r.extra||'');
      if(/준우승|2위|은메달/.test(s)&&!/우승팀|종합 우승|팀 우승|공동 1위/.test(s))return 'silver';
      if(/우승|1위|금메달|대상|MVP|올해의|수상|최초|달성|돌파|획득 성공|승리/.test(s))return 'gold';
      if(/3위|동메달/.test(s))return 'bronze';
      if(/감독|코치|코칭|교관|교육|지도|조교/.test(s))return 'role';
      if(/제작|몸연기|주최|운영|개장|시작|창설|개설|공개/.test(s))return 'creative';
      return 'neutral';
    }
    // Reuse the already-delivered announcement manifest; never fetch or guess image IDs.
    const raidNoticeNames={wowonyxia:'오닉시아',wowdeep:'지하심굴'};
    function raidNoticeImage(key){
      const target=raidNoticeNames[key];
      if(!target)return '';
      try{
        const state=JSON.parse(decodeURIComponent(document.body.dataset.siteAnnouncements||''));
        const items=[...(state.items||[]),...(state.archive||[])];
        const matches=items.filter(item=>{
          const title=typeof item?.title==='string'?norm(item.title):'';
          return (item.raidKey?item.raidKey===key:title.includes(target)&&!Object.values(raidNoticeNames).some(other=>other!==target&&title.includes(other)))&&typeof item.src==='string'&&/^\/media\/site-announcement\/[a-f0-9-]{36}$/.test(item.src);
        });
        return matches.length===1?matches[0].src:'';
      }catch{return ''}
    }
    function markImageUnavailable(image,cover){
      // Reserve exactly the same media slot if decoding or fetching fails.
      image.setAttribute('aria-hidden','true');cover.classList.add('cv-media-unavailable');
    }
    function makeCard(r,child=false){
      const entry=node('div',child?'cv-child-entry':'cv-entry'); entry.dataset.record=String(r.id);entry.dataset.tone=tone(r);entry.dataset.careerViewKey=r.recordKey||'group:'+r.id;
      const card=node('details','cv-card');
      const summary=node('summary','cv-record');
      const copy=node('span','cv-copy');
      const kind=r.groupMembers?'콘텐츠 그룹':{gold:'수상 · 성과',silver:'입상',bronze:'입상',role:'지도 · 연출',creative:'제작 · 운영',neutral:'활동 · 기록',server:r.tags.includes('대규모 서버')?'대규모 서버':'서버 · 기록'}[entry.dataset.tone];
      copy.append(node('span','cv-kind',kind));
      copy.append(node('span','cv-headline',r.name));
      if(r.headline!==r.name)copy.append(node('span','cv-achievement',r.headline));
      if(r.context)copy.append(node('span','cv-context',r.context));
      if(r.extra&&!r.results.length&&!/미확인/.test(r.extra)&&r.extra!==r.info)copy.append(node('span','cv-extra',r.extra));
      summary.append(copy);
      const key=artFor(r),media=art[key],reference=r.groupMembers?null:recordReferences[r.oldName||r.name];
      if(r.customImage){
        const cover=node('span','cv-media');cover.dataset.art='custom';
        const image=node('img','cv-image');image.alt=r.name;image.loading='lazy';image.decoding='async';image.src=r.customImage;
        image.addEventListener('error',()=>markImageUnavailable(image,cover),{once:true});
        cover.append(image,node('span','cv-media-label',r.name));summary.classList.add('cv-with-media');summary.append(cover);
      }
      if(r.customImage===null&&media){
        const cover=node('span','cv-media');cover.dataset.art=key;
        const image=node('img','cv-image');image.alt='';image.loading='lazy';image.decoding='async';image.src=raidNoticeNames[key]?(raidNoticeImage(key)||'assets/career-media/wow.webp'):(media[1]?.startsWith('assets/announcements/')?media[1]:'assets/career-media/'+key+'.webp');
        image.addEventListener('error',()=>{if(raidNoticeNames[key]&&!image.getAttribute('src').endsWith('/wow.webp')){image.src='assets/career-media/wow.webp';return}markImageUnavailable(image,cover)});
        cover.append(image,node('span','cv-media-label',media[0]));summary.classList.add('cv-with-media');summary.append(cover);
      }
      if(r.customImage===null&&!media&&reference?.image){
        const cover=node('span','cv-media cv-reference-media');cover.dataset.reference=reference.style;
        const image=node('img','cv-image cv-reference-image');
        image.alt=reference.label;image.loading='lazy';image.decoding='async';image.referrerPolicy='no-referrer';
        image.addEventListener('error',()=>markImageUnavailable(image,cover),{once:true});
        image.src=reference.image;
        cover.append(image,node('span','cv-media-label',reference.label));
        summary.classList.add('cv-with-media');summary.append(cover);
      }
      const detail=node('div','cv-detail');
      const meta=node('span','cv-detail-meta',[r.year==='레거시'?'':r.year+'년 '+r.displayDate,media?media[0]:''].filter(Boolean).join(' · '));
      if(meta.textContent)detail.append(meta);
      detail.append(node('p','',r.displayInfo));
      const detailsTags=r.tags.filter(t=>!t.includes('미확인'));
      if(detailsTags.length)detail.append(node('small','',detailsTags.join(' · ')));
      if(reference?.links?.length){
        const links=node('div','cv-reference-links');links.setAttribute('aria-label','관련 자료');
        for(const [label,url] of reference.links){
          const link=node('a','cv-reference-link',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
          links.append(link);
        }
        detail.append(links);
      }
      card.append(summary,detail);entry.append(card);(child?childEntries:entries).set(r.id,entry);
      if(!child&&r.year!=='레거시')anim.push(entry);
      if(child&&r.results.length){const outcomes=makeOutcomeBranch(r);outcomes.classList.add('cv-group-outcomes');detail.append(outcomes)}
      if(r.groupMembers){entry.classList.add('cv-content-group');const stack=node('div','cv-group-children');stack.setAttribute('aria-label',r.name+' 하위 기록');for(const member of r.groupMembers)stack.append(makeCard(member,true));detail.append(stack);summary.setAttribute('aria-label',r.name+' 그룹 '+r.groupMembers.length+'개 기록 펼치기');}
      summary.addEventListener('click',()=>markSelected(r));
      card.addEventListener('toggle',()=>{invalidateLayout();detail.getAnimations?.().forEach(animation=>animation.cancel());if(card.open&&!reduced()&&!entry.hidden&&detail.animate){detail.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'ease-out'});}});
      return entry;
    }
    function makeOutcomeBranch(r){
      const branch=node('div','cv-outcomes');
      branch.setAttribute('aria-label',r.name+' 주요 성과');
      for(const [kind,label,detail] of r.results){
        const item=node('div','cv-outcome');item.dataset.kind=kind;
        const copy=node('div','cv-outcome-copy');
        copy.append(node('strong','cv-outcome-title',label));
        if(detail)copy.append(node('span','cv-outcome-detail',detail));
        item.append(copy);branch.append(item);
      }
      return branch;
    }
    let ordinal=0;
    for(const y of years.filter(y=>y!=='레거시')){
      const list=byYear(y);
      const year=node('section','cv-year');year.dataset.year=y;
      const heading=node('h2','cv-year-heading');heading.append(node('span','',y),node('small','',list.length+'건'));
      year.append(heading);axis.append(year);markers.set(y,heading);
      const mapButton=button('cv-map-year','',()=>jump(heading));mapButton.setAttribute('aria-label',y+'년 '+list.length+'건 위치로 이동');
      const mapLabel=node('span','cv-map-label');mapLabel.append(node('strong','',y));
      mapButton.append(mapLabel);nav.append(mapButton);yearButtons.set(y,mapButton);
      for(const m of [...new Set(list.map(r=>r.month))]){
        const records=list.filter(r=>r.month===m);
        const month=node('section','cv-month');month.dataset.month=String(m);month.dataset.year=y;
        const title=node('h3','cv-month-title',m+'월');month.append(title);months.push(month);
        for(const record of records){
          const pair=node('div','cv-pair');
          const card=makeCard(record);
          pair.dataset.tone=card.dataset.tone;
          card.classList.add(ordinal++%2===0?'cv-left':'cv-right');
          pair.append(card);
          const junction=button('cv-junction','',()=>{choose(record);card.querySelector('details').open=true;});
          junction.title=record.name+' 상세 보기';junction.setAttribute('aria-label',junction.title);junction.setAttribute('aria-pressed','false');
          pair.append(junction);
          if(record.results.length){pair.classList.add('cv-has-outcomes');pair.append(makeOutcomeBranch(record));}
          month.append(pair);
        }
        year.append(month);
      }
    }
    const legacyHead=node('h2','cv-legacy-heading','기타');legacy.append(legacyHead);
    const legacyGrid=node('div','cv-legacy-grid'); legacy.append(legacyGrid);
    const legacyRecords=byYear('레거시');
    for(const r of legacyRecords){const entry=makeCard(r);entry.dataset.legacy='true';legacyGrid.append(entry);}
    const legacyButton=button('cv-legacy-link','기타',()=>jump(legacyHead)); nav.append(legacyButton);
    const viewport=()=>{
      if(scrollRoot&&scrollRoot!==document.scrollingElement){const r=scrollRoot.getBoundingClientRect();return {top:Math.max(0,r.top),bottom:Math.min(innerHeight,r.bottom)};}
      return {top:0,bottom:innerHeight};
    };
    // Cache untransformed document-space positions. Scroll frames read the
    // axis/root once, then calculate motion from numbers, not every DOM node.
    let geometry=null, layoutDirty=true, currentYear=null, activeMonth=null, legacyWasActive=null;
    const glow=node('div','cv-scroll-glow-v2'), focusLine=node('div','cv-scroll-line-v2');
    glow.setAttribute('aria-hidden','true');focusLine.setAttribute('aria-hidden','true');
    panel.append(glow);axis.append(focusLine);
    function invalidateLayout(){layoutDirty=true;schedule();}
    function readGeometry(){
      if(layoutDirty||!scrollRoot){const root=getRoot();if(root!==scrollRoot){scrollRoot=root;snapNext=true;}}
      if(!query.value.trim()&&!restoreFrame)lastBrowsePosition=scrollTop();
      const {top,bottom}=viewport();
      const barBottom=bar.getBoundingClientRect().bottom;
      const activeTop=Math.max(top,Math.min(barBottom,bottom-80));
      const usable=Math.max(1,bottom-activeTop);
      const arrivalStart=activeTop+usable*.94;
      const travel=Math.max(120,usable*.46);
      const focusY=activeTop+usable*.48;
      const axisRect=axis.getBoundingClientRect();
      const scrollRange=Math.max(0,(scrollRoot?.scrollHeight||0)-(scrollRoot?.clientHeight||0));
      const distanceToEnd=Math.max(0,scrollRange-scrollTop());
      const tail=scrollRange>2?ease(1-distanceToEnd/Math.max(150,usable*.38)):1;
      const rm=reduced();
      if(layoutDirty||!geometry){
        const compact=matchMedia('(max-width:700px)').matches;
        const pad=parseFloat(getComputedStyle(axis).paddingRight)||0;
        const items=[];
        for(const entry of anim){
          if(entry.hidden||!entry.getClientRects().length)continue;
          const r=entry.getBoundingClientRect();
          const height=entry.firstElementChild.open?entry.querySelector('summary').offsetHeight:r.height;
          items.push({entry,top:r.top-axisRect.top,bottom:r.bottom-axisRect.top,center:r.top-axisRect.top+height/2,direction:compact||entry.classList.contains('cv-right')?1:-1});
        }
        geometry={compact,pad,items,years:[...markers].filter(([,marker])=>!marker.parentElement.hidden).map(([y,marker])=>[y,marker.getBoundingClientRect().top-axisRect.top]),months:months.filter(month=>!month.hidden&&!month.parentElement.hidden).map(month=>[month,month.getBoundingClientRect().top-axisRect.top]),legacyTop:legacyHead.getBoundingClientRect().top-axisRect.top,panelHeight:panel.offsetHeight,panelOffset:axisRect.top-panel.getBoundingClientRect().top};
        const live=new Set(items.map(item=>item.entry));
        for(const entry of motion.keys())if(!live.has(entry))motion.delete(entry);
        layoutDirty=false;
      }
      const {compact,pad,items}=geometry;
      const drift=(compact?Math.max(12,pad-3):Math.max(32,pad-3))*(rm?.45:1);
      const focus=Math.max(0,Math.min(axisRect.height,focusY-axisRect.top));
      // The glow is now bounded to a small composited surface, not a gradient
      // covering the entire scrollable document.
      const glowY=Math.max(0,Math.min(Math.max(0,geometry.panelHeight-580),Math.round(focus+geometry.panelOffset)-290));
      const lineY=Math.max(0,Math.min(Math.max(0,axisRect.height-180),Math.round(focus)-90));
      const glowTransform='translate3d(-50%,'+glowY+'px,0)',lineTransform='translate3d(-50%,'+lineY+'px,0)';
      if(glow.style.transform!==glowTransform)glow.style.transform=glowTransform;
      if(focusLine.style.transform!==lineTransform)focusLine.style.transform=lineTransform;
      let current=null;
      for(const [y,pos] of geometry.years)if(pos+axisRect.top<=activeTop+Math.max(70,usable*.35))current=y;
      if(!current)current=geometry.years[0]?.[0];
      let currentMonth=null;
      for(const [month,pos] of geometry.months)if(pos+axisRect.top<=focusY)currentMonth=month;
      const legacyActive=!legacy.hidden&&(geometry.legacyTop+axisRect.top<=focusY||distanceToEnd<=2);
      for(const {entry,top:et,bottom:eb,center,direction} of items){
        const visible=eb+axisRect.top>=activeTop-120&&et+axisRect.top<=bottom+120;
        const target=Math.max(ease((arrivalStart-(center+axisRect.top))/travel),tail);
        const previous=motion.get(entry);
        const value=snapNext||rm||!visible||!previous?target:previous.value;
        if(previous){Object.assign(previous,{value,target,visible,drift,direction,compact});}
        else motion.set(entry,{value,target,visible,drift,direction,compact});
      }
      const nextMonth=legacyActive?null:currentMonth;
      if(activeMonth!==nextMonth){if(activeMonth)activeMonth.firstElementChild.dataset.current='false';if(nextMonth)nextMonth.firstElementChild.dataset.current='true';activeMonth=nextMonth;}
      if(currentYear!==current||legacyWasActive!==legacyActive){
        for(const [y,b] of yearButtons){const active=!legacyActive&&current===y;b.setAttribute('aria-current',String(active));markers.get(y).dataset.current=String(active);}
        legacyButton.setAttribute('aria-current',String(legacyActive));currentYear=current;legacyWasActive=legacyActive;
      }
      snapNext=false;dirty=false;
    }
    function update(time){
      raf=0;
      if(!attached||document.hidden||!section.classList.contains('active')){lastFrame=0;return;}
      if(dirty)readGeometry();
      const dt=lastFrame?Math.min(48,Math.max(1,time-lastFrame)):16;
      lastFrame=time;
      const alpha=1-Math.exp(-dt/35),rm=reduced();
      let moving=false;
      for(const [entry,state] of motion){
        const delta=state.target-state.value;
        state.value=Math.abs(delta)<.004||!state.visible||rm?state.target:state.value+delta*alpha;
        moving||=state.value!==state.target;
        const next=state.value.toFixed(3);
        const key=[next,state.drift,state.direction,state.compact,rm].join(':');
        if(state.applied===key)continue;
        state.applied=key;
        if(entry.style.getPropertyValue('--cv-p')!==next)entry.style.setProperty('--cv-p',next);
        const v=state.value,drift=(1-v)*state.drift,card=entry.firstElementChild;
        card.style.transform='translate3d('+(state.direction*drift).toFixed(2)+'px,'+(rm?0:(1-v)*(state.compact?8:14)).toFixed(2)+'px,0) scale('+(rm?1:1-(1-v)*(state.compact?.04:.06)).toFixed(4)+')';
        card.style.opacity=rm?'1':(.82+.18*v).toFixed(3);
        entry.style.setProperty('--cv-drift',drift.toFixed(2)+'px');
        entry.style.setProperty('--cv-branch',String(ease((v-.28)/.72)));
        if(entry.parentElement.classList.contains('cv-has-outcomes'))entry.parentElement.style.setProperty('--cv-outcome-p',rm?'1':String(ease((v-.35)/.65)));
      }
      if(moving||dirty)raf=requestAnimationFrame(update);else lastFrame=0;
    }
    function schedule(){dirty=true;if(attached&&!raf&&!document.hidden)raf=requestAnimationFrame(update);}
    function onScroll(event){if(event.target===scrollRoot||event.target===document||event.target===window)schedule();}
    function jump(target,focus=false){
      scrollRoot=getRoot();
      const r=target.getBoundingClientRect(), v=viewport();
      // Header remains visible, and selected card lands in its fully attached region.
      const reserved=Math.max(76,bar.offsetHeight+24);
      const destination=scrollTop()+r.top-v.top-reserved;
      snapNext=true;
      // Year/search navigation scrolls smoothly without creating a second
      // animation loop. A subsequent wheel or jump replaces this request.
      scrollRoot?.scrollTo({top:destination,behavior:reduced()?'instant':'smooth'});
      if(focus)target.querySelector('summary')?.focus({preventScroll:true});
      schedule();
    }
    function matches(){
      const tokens=query.value.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
      return rows.filter(r=>tokens.every(token=>{
        const t=norm(token.replace(/^[（(]+|[）)]+$/g,'')), index={vr:1,'비vr':1,'게임':0,'비게임':0}[t];
        if(typeof index==='number')return norm(r.tags[index]||'')===t;
        if(t==='서버')return r.tags.includes('서버')||r.tags.includes('대규모 서버');
        if(t==='우승')return r.terms.replaceAll('준우승','').includes(t);
        if(t==='코치')return /코치|코칭|교관|조교|교육|지도/.test(r.terms);
        return r.terms.includes(t);
      }));
    }
    function markSelected(r){
      if(r&&parentByChild.has(r.id))r=parentByChild.get(r.id);
      if(selected){const old=entries.get(selected.id);old?.removeAttribute('data-selected');old?.parentElement.querySelector('.cv-junction')?.setAttribute('aria-pressed','false');}
      selected=r;
      if(r){const entry=entries.get(r.id);entry.dataset.selected='true';if(entry.parentElement.classList.contains('cv-pair'))entry.parentElement.querySelector('.cv-junction')?.setAttribute('aria-pressed','true');}
      count.title=r?.name||'';
    }
    function choose(r){
      results.hidden=true;toggle.setAttribute('aria-expanded','false');const parent=parentByChild.get(r.id),target=entries.get(parent?.id||r.id);markSelected(r);if(parent){target.querySelector('details').open=true;const child=childEntries.get(r.id);child.querySelector('details').open=true;invalidateLayout();jump(child,true)}else jump(target,true);
    }
    function filterTimeline(list){
      const ids=list&&new Set(list.map(r=>parentByChild.get(r.id)?.id||r.id));
      let visibleOrdinal=0;
      for(const [id,entry] of entries){
        entry.hidden=!!ids&&!ids.has(id);
        if(!entry.hidden&&entry.dataset.legacy!=='true'){
          const left=visibleOrdinal++%2===0;
          entry.classList.toggle('cv-left',left);
          entry.classList.toggle('cv-right',!left);
        }
        if(entry.hidden)motion.delete(entry);
        if(ids)entry.dataset.match=String(ids.has(id));else entry.removeAttribute('data-match');
      }
      for(const pair of axis.querySelectorAll('.cv-pair'))pair.hidden=!pair.querySelector('.cv-entry:not([hidden])');
      for(const month of months)month.hidden=!month.querySelector('.cv-entry:not([hidden])');
      for(const [y,marker] of markers){
        const visible=byYear(y).filter(r=>!ids||ids.has(r.id)).length;
        marker.parentElement.hidden=!visible;marker.querySelector('small').textContent=visible+'건';
        const b=yearButtons.get(y);b.disabled=!visible;b.title=visible?`${y}년 ${visible}건`:'검색 결과 없음';
      }
      legacy.hidden=!legacy.querySelector('.cv-entry:not([hidden])');legacyButton.disabled=legacy.hidden;
      axis.hidden=!axis.querySelector('.cv-entry:not([hidden])');empty.hidden=!ids||ids.size>0;
      exportButton.disabled=ids?.size===0;
      count.textContent=(list?list.length:rows.length)+'개 기록';
      snapNext=true;invalidateLayout();
    }
    function renderSearch(navigate=true){
      const list=matches();
      panel.classList.add('cv-searching');
      markSelected(null);
      filterTimeline(list);
      toggle.hidden=false;clear.hidden=false;toggle.textContent='목록';toggle.setAttribute('aria-expanded','false');
      results.replaceChildren(node('div','cv-result-count','검색 결과 '+list.length+'건'));
      for(const y of searchYears){
        const found=list.filter(r=>r.year===y);if(!found.length)continue;
        const group=node('div','cv-result-group');group.append(node('h3','',y==='레거시'?'기타':y+'년'));
        for(const r of found){
          const b=button('cv-result','',()=>choose(r));
          b.append(node('span','cv-result-date',r.date),node('strong','',r.name),node('span','cv-result-info',r.headline===r.name?r.info:r.headline+' · '+r.context));group.append(b);
        }
        results.append(group);
      }
      if(!list.length)results.append(node('p','','일치하는 기록이 없습니다.'));
      results.hidden=true;
      if(navigate){if(list.length){const y=parentByChild.get(list[0].id)?.year||list[0].year;jump(y==='레거시'?legacyHead:markers.get(y))}
      else{scrollRoot=getRoot();setScroll(0);}}
    }
    function clearSearch(restore){
      if(restoreFrame)cancelAnimationFrame(restoreFrame);restoreFrame=0;
      const origin=searchOrigin;
      query.value='';results.hidden=true;toggle.hidden=true;clear.hidden=true;panel.classList.remove('cv-searching');
      toggle.setAttribute('aria-expanded','false');
      markSelected(null);
      filterTimeline(null);
      if(restore&&origin!==null){
        scrollRoot=getRoot();snapNext=true;setScroll(origin);
        // Re-expose the original month geometry before restoring a position that was
        // beyond the shortened, filtered scroll range. No queued restore survives input.
        restoreFrame=requestAnimationFrame(()=>{
          scrollRoot=getRoot();snapNext=true;setScroll(origin);
          restoreFrame=requestAnimationFrame(()=>{restoreFrame=0;scrollRoot=getRoot();snapNext=true;setScroll(origin);lastBrowsePosition=origin;schedule()});
        });
      }
      searchOrigin=null;pendingOrigin=null;schedule();
    }
    query.addEventListener('input',()=>{
      if(restoreFrame)cancelAnimationFrame(restoreFrame);restoreFrame=0;
      if(!query.value.trim()){clearSearch(true);return;}
      if(searchOrigin===null){scrollRoot=getRoot();searchOrigin=pendingOrigin??lastBrowsePosition;}
      renderSearch();
    });
    query.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();clearSearch(true);}});
    query.addEventListener('pointerdown',()=>{if(searchOrigin===null&&!query.value.trim()){scrollRoot=getRoot();pendingOrigin=scrollTop();}});
    query.addEventListener('focus',()=>{if(searchOrigin===null&&!query.value.trim()&&pendingOrigin===null)pendingOrigin=lastBrowsePosition;});
    const outside=e=>{if(!bar.contains(e.target)&&!results.hidden){results.hidden=true;toggle.setAttribute('aria-expanded','false');}};
    const observer=new ResizeObserver(invalidateLayout);
    const resize=()=>{
      if(!attached){
        attached=true;window.addEventListener('scroll',onScroll,{passive:true,capture:true});
        window.addEventListener('resize',invalidateLayout,{passive:true});
        document.addEventListener('pointerdown',outside);
        window.addEventListener('mws-motion-change',schedule);observer.observe(panel);observer.observe(bar);observer.observe(axis);for(const entry of anim)observer.observe(entry);
      }
      scrollRoot=getRoot();snapNext=true;invalidateLayout();
    };
    const suspend=()=>{
      if(!attached)return;attached=false;if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;snapNext=true;
      if(restoreFrame)cancelAnimationFrame(restoreFrame);restoreFrame=0;
      for(const entry of anim)entry.querySelector('.cv-detail').getAnimations?.().forEach(animation=>animation.cancel());
      window.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',invalidateLayout);
      document.removeEventListener('pointerdown',outside);window.removeEventListener('mws-motion-change',schedule);observer.disconnect();
      // Sticky layout has no scroll-linked inline geometry to reset.
    };
    const visibility=()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;if(restoreFrame)cancelAnimationFrame(restoreFrame);restoreFrame=0;for(const entry of anim)entry.querySelector('.cv-detail').getAnimations?.().forEach(animation=>animation.cancel());}else{snapNext=true;invalidateLayout();}};
    function captureView(){
      const root=getRoot(),top=root?.scrollTop||0;
      return {top,query:query.value,searchOrigin,resultsOpen:!results.hidden,expanded:[...panel.querySelectorAll('[data-career-view-key]')].filter(e=>e.firstElementChild?.open).map(e=>e.dataset.careerViewKey),selected:selected?(selected.recordKey||'group:'+selected.id):null};
    }
    function setSyncStatus(message,busy=false){
      syncStatus.hidden=!message;syncText.textContent=message;retryButton.hidden=busy;retryButton.disabled=busy;
    }
    // Complete the DOM before exposing it; never replace the source with an
    // unfinished card tree. Preserve the old working view if construction fails.
    window.mwsCareerEditor?.attach(panel,rows);
    if(previous?.panel?.isConnected)previous.panel.replaceWith(panel);else section.append(panel);
    source.hidden=true;
    document.addEventListener('visibilitychange',visibility);
    resize();
    if(view){
      query.value=view.query;searchOrigin=view.searchOrigin;
      if(query.value.trim()){renderSearch(false);results.hidden=!view.resultsOpen;toggle.setAttribute('aria-expanded',String(view.resultsOpen))}
      const expanded=new Set(view.expanded);
      for(const entry of panel.querySelectorAll('[data-career-view-key]'))if(expanded.has(entry.dataset.careerViewKey))entry.firstElementChild.open=true;
      const selectedRow=displayRows.find(r=>(r.recordKey||'group:'+r.id)===view.selected);
      if(selectedRow)markSelected(selectedRow);
      scrollRoot=getRoot();setScroll(view.top);lastBrowsePosition=view.top;snapNext=true;invalidateLayout();
    }
    return {panel,resize,suspend,captureView,setSyncStatus,destroy(){suspend();document.removeEventListener('visibilitychange',visibility);panel.remove();source.hidden=true}};
  }
})();
