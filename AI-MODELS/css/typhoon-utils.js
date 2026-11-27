/**
 * 태풍 데이터 시각화 유틸리티 함수 모음
 * @module TyphoonUtils
 */
const TyphoonUtils = {
    /**
     * 날짜 포맷 변환 (YYYY-MM-DD -> YYYY년 MM월 DD일)
     * @param {string} dateString - 변환할 날짜 문자열 (YYYY-MM-DD 형식)
     * @returns {string} 변환된 날짜 문자열
     */
    formatDate: function(dateString) {
        const parts = dateString.split('-');
        if (parts.length !== 3) return dateString;
        
        return `${parts[0]}년\n${parts[1]}월 ${parts[2]}일`;
    },
    
    /**
     * 시간 포맷 변환 (HH -> HHZ)
     * @param {string|number} hour - 시간 (숫자 또는 문자열)
     * @returns {string} 변환된 시간 문자열
     */
    formatHour: function(hour) {
        const hourStr = hour.toString().padStart(2, '0');
        return `${hourStr}Z`;
    },
    
    /**
     * 이미지 경로 생성 (소문자 우선)
     * @param {string} year - 연도
     * @param {string} month - 월
     * @param {string} day - 일
     * @param {string} hour - 시간
     * @param {string} type - 이미지 타입 (track, mws, mslp, track_time)
     * @param {string} typhoonName - 태풍 이름
     * @returns {string} 생성된 이미지 경로
     */
    createImagePath: function(year, month, day, hour, type, typhoonName) {
        const dateStr = `${year}${month}${day}`;
        // 태풍 이름을 그대로 사용 (각 태풍마다 대소문자가 다를 수 있음)
        const path = `./${year}/${month}/${day}/multi_${type}_${typhoonName}_${dateStr}T${hour}.png`;
        return path;
    },


    
    /**
     * 요소 표시/숨김 토글
     * @param {HTMLElement} element - 토글할 HTML 요소
     * @param {boolean} show - 표시 여부
     */
    toggleElementVisibility: function(element, show) {
        if (show) {
            element.style.display = 'block';
        } else {
            element.style.display = 'none';
        }
    },
    
    /**
     * 이미지 로드 오류 처리
     * @param {HTMLImageElement} imgElement - 이미지 요소
     * @param {Function} errorCallback - 오류 발생 시 실행할 콜백 함수
     */
    handleImageError: function(imgElement, errorCallback) {
        imgElement.onerror = function() {
            if (typeof errorCallback === 'function') {
                errorCallback();
            }
        };
    },
    
    /**
     * 태풍 데이터 타입 목록
     */
    dataTypes: ['track', 'mws', 'mslp', 'track_time'],
    
    /**
     * 태풍 데이터 타입 레이블
     */
    dataTypeLabels: {
        'track': 'TRACK',
        'mws': 'MWS',
        'mslp': 'MSLP',
        'track_time': 'TRACK Time'
    },
    
    /**
     * 스크롤을 특정 요소로 부드럽게 이동
     * @param {string} elementId - 스크롤할 요소의 ID
     */
    scrollToElement: function(elementId) {
        const element = document.getElementById(elementId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth' });
        }
    },
    
    /**
     * 디바운스 함수 - 연속적인 함수 호출을 제한
     * @param {Function} func - 실행할 함수
     * @param {number} wait - 대기 시간 (밀리초)
     * @returns {Function} 디바운스된 함수
     */
    debounce: function(func, wait) {
        let timeout;
        return function(...args) {
            const context = this;
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(context, args), wait);
        };
    }
};

// 브라우저 환경에서만 window 객체에 추가
if (typeof window !== 'undefined') {
    window.TyphoonUtils = TyphoonUtils;
}

// CommonJS 환경에서 모듈 내보내기
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TyphoonUtils;
} 