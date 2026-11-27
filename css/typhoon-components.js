/**
 * TyphoonApp - 태풍 데이터 시각화 애플리케이션의 메인 클래스
 * 객체지향적 접근 방식으로 구현된 태풍 데이터 시각화 웹 애플리케이션
 */
class TyphoonApp {
    /**
     * TyphoonApp 생성자
     */
    constructor() {
        this.imageViewer = new ImageViewer();
        this.folderNavigator = new FolderNavigator();
        this.compareMode = new CompareMode();
        
        this.init();
    }
    
    /**
     * 애플리케이션 초기화 메서드
     */
    init() {
        document.addEventListener('DOMContentLoaded', () => {
            this.imageViewer.init();
            this.folderNavigator.init();
            this.compareMode.init();
            
            // 이미지 클릭 이벤트 설정
            this.setupImageClickEvents();
        });
    }
    
    /**
     * 이미지 클릭 이벤트 설정
     */
    setupImageClickEvents() {
        document.querySelectorAll('.track-item img').forEach(img => {
            img.addEventListener('click', () => {
                const imgSrc = img.getAttribute('data-full') || img.src;
                this.imageViewer.showOverlay(imgSrc);
            });
        });
        
        document.querySelectorAll('.file').forEach(file => {
            file.addEventListener('click', () => {
                const path = file.getAttribute('data-path');
                
                if (this.compareMode.isActive() && this.compareMode.isFirstImageSelected()) {
                    this.compareMode.setSecondImage(path);
                } else {
                    const previewTitle = document.getElementById('previewTitle');
                    previewTitle.textContent = file.textContent;
                    this.imageViewer.setPreviewImage(path);
                    
                    if (this.compareMode.isActive()) {
                        this.compareMode.setFirstImageSelected(true);
                    }
                }
            });
        });
    }
}

/**
 * ImageViewer - 이미지 미리보기 및 오버레이 기능을 담당하는 클래스
 */
class ImageViewer {
    /**
     * ImageViewer 초기화
     */
    init() {
        this.setupOverlayEvents();
    }
    
    /**
     * 오버레이 이벤트 설정
     */
    setupOverlayEvents() {
        const overlay = document.getElementById('imageOverlay');
        const closeBtn = document.getElementById('closeOverlay');
        
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.hideOverlay();
        });
        
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                this.hideOverlay();
            }
        });
    }
    
    /**
     * 이미지 오버레이 표시
     * @param {string} imgSrc - 표시할 이미지 경로
     */
    showOverlay(imgSrc) {
        const overlay = document.getElementById('imageOverlay');
        const overlayImg = document.getElementById('overlayImg');
        
        overlayImg.src = imgSrc;
        overlay.classList.add('active');
        
        overlayImg.onclick = (e) => {
            e.stopPropagation();
            window.open(imgSrc, '_blank');
        };
    }
    
    /**
     * 이미지 오버레이 숨기기
     */
    hideOverlay() {
        document.getElementById('imageOverlay').classList.remove('active');
    }
    
    /**
     * 미리보기 이미지 설정
     * @param {string} path - 이미지 경로
     */
    setPreviewImage(path) {
        const previewImage = document.getElementById('previewImage');
        previewImage.src = path;
        previewImage.style.display = 'block';
        
        previewImage.onerror = () => {
            previewImage.style.display = 'none';
            document.getElementById('previewTitle').textContent = '이미지를 불러올 수 없습니다.';
        };
        
        previewImage.onclick = () => {
            window.open(path, '_blank');
        };
    }
}

/**
 * FolderNavigator - 폴더 탐색 기능을 담당하는 클래스
 */
class FolderNavigator {
    /**
     * FolderNavigator 초기화
     */
    init() {
        this.setupFolderToggleEvents();
    }
    
    /**
     * 폴더 토글 이벤트 설정
     */
    setupFolderToggleEvents() {
        document.querySelectorAll('.folder-header').forEach(header => {
            header.addEventListener('click', (e) => {
                e.stopPropagation();
                const content = header.nextElementSibling;
                const toggle = header.querySelector('.folder-toggle');
                
                if (content.style.display === 'none' || !content.style.display) {
                    content.style.display = 'block';
                    toggle.textContent = '▼';
                } else {
                    content.style.display = 'none';
                    toggle.textContent = '▶';
                }
            });
        });
    }
}

/**
 * CompareMode - 이미지 비교 모드 기능을 담당하는 클래스
 */
class CompareMode {
    /**
     * CompareMode 생성자
     */
    constructor() {
        this.active = false;
        this.firstImageSelected = false;
    }
    
    /**
     * CompareMode 초기화
     */
    init() {
        const compareToggle = document.getElementById('compareToggle');
        
        compareToggle.addEventListener('click', () => {
            this.toggleCompareMode();
            
            if (this.active) {
                compareToggle.textContent = '비교 모드 (활성)';
                this.firstImageSelected = true;
            } else {
                compareToggle.textContent = '비교 모드';
                document.getElementById('compareContainer').classList.remove('active');
                this.firstImageSelected = false;
            }
        });
    }
    
    /**
     * 비교 모드 토글
     */
    toggleCompareMode() {
        this.active = !this.active;
        document.getElementById('compareToggle').classList.toggle('active');
    }
    
    /**
     * 비교 모드 활성화 여부 반환
     * @returns {boolean} 비교 모드 활성화 여부
     */
    isActive() {
        return this.active;
    }
    
    /**
     * 첫 번째 이미지 선택 여부 반환
     * @returns {boolean} 첫 번째 이미지 선택 여부
     */
    isFirstImageSelected() {
        return this.firstImageSelected;
    }
    
    /**
     * 첫 번째 이미지 선택 여부 설정
     * @param {boolean} selected - 선택 여부
     */
    setFirstImageSelected(selected) {
        this.firstImageSelected = selected;
    }
    
    /**
     * 두 번째 이미지 설정
     * @param {string} path - 이미지 경로
     */
    setSecondImage(path) {
        const compareContainer = document.getElementById('compareContainer');
        const compareImage = document.getElementById('compareImage');
        
        compareImage.src = path;
        compareContainer.classList.add('active');
        compareImage.style.display = 'block';
        
        compareImage.onerror = () => {
            compareImage.style.display = 'none';
        };
        
        compareImage.onclick = () => {
            window.open(path, '_blank');
        };
    }
}

// 애플리케이션 인스턴스 생성
const typhoonApp = new TyphoonApp(); 