/**
 * TyphoonData - 태풍 데이터 관리 클래스
 * 태풍 데이터의 로딩, 처리 및 관리를 담당
 */
class TyphoonData {
    /**
     * TyphoonData 생성자
     * @param {string} typhoonName - 태풍 이름
     */
    constructor(typhoonName) {
        this.typhoonName = typhoonName;
        this.dates = [];
        this.currentData = null;
    }
    
    /**
     * 태풍 데이터 초기화
     * @param {Object} config - 설정 객체
     * @param {Array} config.dates - 날짜 데이터 배열
     */
    init(config) {
        if (config && Array.isArray(config.dates)) {
            this.dates = config.dates;
        }
    }
    
    /**
     * 날짜 데이터 추가
     * @param {Object} dateData - 날짜 데이터 객체
     * @param {string} dateData.year - 연도
     * @param {string} dateData.month - 월
     * @param {string} dateData.day - 일
     * @param {Array} dateData.hours - 시간 배열
     */
    addDate(dateData) {
        if (!dateData || !dateData.year || !dateData.month || !dateData.day || !Array.isArray(dateData.hours)) {
            console.error('유효하지 않은 날짜 데이터입니다.');
            return;
        }
        
        this.dates.push(dateData);
    }
    
    /**
     * 특정 날짜의 데이터 가져오기
     * @param {string} year - 연도
     * @param {string} month - 월
     * @param {string} day - 일
     * @returns {Object|null} 날짜 데이터 객체 또는 null
     */
    getDateData(year, month, day) {
        return this.dates.find(date => 
            date.year === year && 
            date.month === month && 
            date.day === day
        ) || null;
    }
    
    /**
     * 모든 날짜 데이터 가져오기
     * @returns {Array} 날짜 데이터 배열
     */
    getAllDates() {
        return [...this.dates];
    }
    
    /**
     * 특정 날짜와 시간에 대한 이미지 경로 생성
     * @param {string} year - 연도
     * @param {string} month - 월
     * @param {string} day - 일
     * @param {string} hour - 시간
     * @param {string} type - 이미지 타입
     * @returns {string} 이미지 경로
     */
    getImagePath(year, month, day, hour, type) {
        return TyphoonUtils.createImagePath(year, month, day, hour, type, this.typhoonName);
    }


    
    /**
     * 특정 날짜와 시간에 대한 모든 이미지 경로 생성
     * @param {string} year - 연도
     * @param {string} month - 월
     * @param {string} day - 일
     * @param {string} hour - 시간
     * @returns {Object} 이미지 경로 객체
     */
    getAllImagePaths(year, month, day, hour) {
        const paths = {};
        
        TyphoonUtils.dataTypes.forEach(type => {
            paths[type] = this.getImagePath(year, month, day, hour, type);
        });
        
        return paths;
    }
    
    /**
     * 태풍 이름 가져오기
     * @returns {string} 태풍 이름
     */
    getTyphoonName() {
        return this.typhoonName;
    }
    
    /**
     * 태풍 이름 설정
     * @param {string} name - 태풍 이름
     */
    setTyphoonName(name) {
        this.typhoonName = name;
    }
    
    /**
     * 현재 선택된 데이터 가져오기
     * @returns {Object|null} 현재 데이터 객체 또는 null
     */
    getCurrentData() {
        return this.currentData;
    }
    
    /**
     * 현재 데이터 설정
     * @param {Object} data - 현재 데이터 객체
     */
    setCurrentData(data) {
        this.currentData = data;
    }
}

// 상세 페이지의 실제 날짜 목록은 realtime-manifest.json에서 로드한다.
// 이 객체는 과거 페이지와의 호환을 위한 빈 기본값만 유지한다.
const typhoonConfig = {
    dates: []
};

// 브라우저 환경에서만 window 객체에 추가
if (typeof window !== 'undefined') {
    window.TyphoonData = TyphoonData;
    window.typhoonConfig = typhoonConfig;
}

// CommonJS 환경에서 모듈 내보내기
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TyphoonData,
        typhoonConfig
    };
} 
