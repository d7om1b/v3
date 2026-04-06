// ========================================
// SPEED CAMERA DETECTOR
// كاشف كاميرات ساهر ورادار السرعة
// ========================================

// بيانات الكاميرات (ستحفظ في localStorage)
let cameras = JSON.parse(localStorage.getItem('speed_cameras')) || [];

// كاميرات افتراضية للبدء بها
const defaultCameras = [
    { lat: 24.7136, lng: 46.6753, type: "رادار سرعة", speed: 120, name: "طريق الملك فهد" },
    { lat: 24.7515, lng: 46.7342, type: "كاميرا حزام", speed: 0, name: "تقاطع العليا" },
    { lat: 24.6921, lng: 46.6855, type: "ساهر", speed: 80, name: "طريق الملك عبدالله" },
    { lat: 24.7742, lng: 46.7375, type: "رادار سرعة", speed: 100, name: "طريق الملك سلمان" },
    { lat: 24.6732, lng: 46.7113, type: "كاميرا إشارة", speed: 60, name: "تقاطع التحلية" }
];

// إضافة الكاميرات الافتراضية إذا كانت القائمة فارغة
if (cameras.length === 0) {
    cameras = [...defaultCameras];
    localStorage.setItem('speed_cameras', JSON.stringify(cameras));
}

// متغيرات الخريطة
let map;
let userMarker;
let userLocation = { lat: 24.7136, lng: 46.6753 }; // الرياض
let cameraMarkers = [];
let watchId;
let lastWarningDistance = Infinity;

// تهيئة الخريطة
function initMap() {
    map = L.map('map').setView([userLocation.lat, userLocation.lng], 14);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        subdomains: 'abcd',
        maxZoom: 19,
        minZoom: 12
    }).addTo(map);
    
    // إضافة علامة المستخدم
    const userIcon = L.divIcon({
        html: '<div style="background: #e94560; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px #e94560;"></div>',
        iconSize: [20, 20],
        className: 'user-marker'
    });
    
    userMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon }).addTo(map);
    
    // إضافة الكاميرات
    loadCamerasOnMap();
    
    // تحديث عدد الكاميرات
    updateCamerasCount();
}

// تحميل الكاميرات على الخريطة
function loadCamerasOnMap() {
    // إزالة العلامات القديمة
    cameraMarkers.forEach(marker => map.removeLayer(marker));
    cameraMarkers = [];
    
    const cameraIcon = L.divIcon({
        html: '<div style="background: #e94560; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 14px; border: 2px solid white; box-shadow: 0 0 10px rgba(233,69,96,0.5);"><i class="fa-solid fa-camera" style="color: white;"></i></div>',
        iconSize: [30, 30],
        className: 'camera-marker'
    });
    
    cameras.forEach((camera, index) => {
        const marker = L.marker([camera.lat, camera.lng], { icon: cameraIcon }).addTo(map);
        marker.bindPopup(`
            <div style="text-align: center;">
                <strong>📷 ${camera.type}</strong><br>
                ${camera.name ? camera.name : ''}<br>
                ${camera.speed > 0 ? `🚗 السرعة المسموحة: ${camera.speed} كم/س` : ''}
                <br>
                <button onclick="deleteCamera(${index})" style="background: #e94560; border: none; padding: 5px 10px; border-radius: 10px; color: white; margin-top: 5px;">🗑️ حذف</button>
            </div>
        `);
        cameraMarkers.push(marker);
    });
}

// حذف كاميرا
function deleteCamera(index) {
    if (confirm('هل أنت متأكد من حذف هذه الكاميرا؟')) {
        cameras.splice(index, 1);
        localStorage.setItem('speed_cameras', JSON.stringify(cameras));
        loadCamerasOnMap();
        updateCamerasCount();
        showToast('تم حذف الكاميرا');
    }
}

// تحديث عدد الكاميرات
function updateCamerasCount() {
    document.getElementById('cameras-count').innerText = cameras.length;
}

// حساب المسافة بين نقطتين (متر)
function calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000; // نصف قطر الأرض بالمتر
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

// التحقق من الكاميرات القريبة
function checkNearbyCameras() {
    let nearestDistance = Infinity;
    let nearestCamera = null;
    let nearbyCount = 0;
    
    cameras.forEach(camera => {
        const distance = calculateDistance(userLocation.lat, userLocation.lng, camera.lat, camera.lng);
        if (distance < 500) { // 500 متر
            nearbyCount++;
        }
        if (distance < 300 && distance < nearestDistance) { // 300 متر للتحذير
            nearestDistance = distance;
            nearestCamera = camera;
        }
    });
    
    // تحديث عدد الكاميرات القريبة
    document.getElementById('nearbyCount').innerText = nearbyCount;
    
    // عرض تحذير إذا كانت هناك كاميرا قريبة
    const warningPanel = document.getElementById('warningPanel');
    const warningDistance = document.getElementById('warningDistance');
    const warningType = document.getElementById('warningType');
    
    if (nearestCamera && nearestDistance < 300) {
        warningPanel.classList.add('show');
        warningDistance.innerText = Math.round(nearestDistance);
        
        let warningText = '';
        if (nearestDistance < 50) warningText = '⚠️ خطر! كاميرا أمامك مباشرة!';
        else if (nearestDistance < 100) warningText = '⚠️ كاميرا قريبة جداً!';
        else if (nearestDistance < 200) warningText = '⚠️ كاميرا أمامك';
        else warningText = '⚠️ انتبه! كاميرا قريبة';
        
        document.querySelector('.warning-title').innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${warningText}`;
        
        if (nearestCamera.speed > 0) {
            warningType.innerHTML = `متر - السرعة المسموحة ${nearestCamera.speed} كم/س`;
        } else {
            warningType.innerHTML = `متر - ${nearestCamera.type}`;
        }
        
        // تغيير لون التحذير حسب المسافة
        if (nearestDistance < 100) {
            warningPanel.style.borderLeftColor = '#ff0000';
            warningPanel.style.background = 'rgba(0,0,0,0.95)';
        } else if (nearestDistance < 200) {
            warningPanel.style.borderLeftColor = '#ff6600';
        } else {
            warningPanel.style.borderLeftColor = '#e94560';
        }
        
        lastWarningDistance = nearestDistance;
    } else {
        warningPanel.classList.remove('show');
    }
}

// تحديث موقع المستخدم
function updateUserLocation(position) {
    userLocation.lat = position.coords.latitude;
    userLocation.lng = position.coords.longitude;
    
    // تحديث علامة المستخدم
    userMarker.setLatLng([userLocation.lat, userLocation.lng]);
    
    // توسيط الخريطة على موقع المستخدم
    map.setView([userLocation.lat, userLocation.lng], 16);
    
    // تحديث حالة الموقع
    document.getElementById('location-status').innerHTML = 'تم التحديث';
    setTimeout(() => {
        document.getElementById('location-status').innerHTML = 'جاري التتبع...';
    }, 2000);
    
    // التحقق من الكاميرات القريبة
    checkNearbyCameras();
}

// خطأ في تحديد الموقع
function locationError(error) {
    console.log('Location error:', error);
    document.getElementById('location-status').innerHTML = 'تعذر تحديد الموقع';
    showToast('يرجى تفعيل خدمة تحديد الموقع', true);
}

// بدء تتبع الموقع
function startTracking() {
    if ('geolocation' in navigator) {
        watchId = navigator.geolocation.watchPosition(updateUserLocation, locationError, {
            enableHighAccuracy: true,
            maximumAge: 5000,
            timeout: 15000
        });
        showToast('تم بدء تتبع الموقع');
    } else {
        showToast('المتصفح لا يدعم تحديد الموقع', true);
    }
}

// إضافة كاميرا جديدة في الموقع الحالي
function addCameraAtCurrentLocation() {
    const type = document.getElementById('cameraType').value;
    const speed = parseInt(document.getElementById('cameraSpeed').value);
    
    cameras.push({
        lat: userLocation.lat,
        lng: userLocation.lng,
        type: type,
        speed: speed,
        name: `موقع عند ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`
    });
    
    localStorage.setItem('speed_cameras', JSON.stringify(cameras));
    loadCamerasOnMap();
    updateCamerasCount();
    closeModal();
    showToast('تم إضافة الكاميرا بنجاح');
}

// عرض رسالة منبثقة
function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.style.position = 'fixed';
    toast.style.bottom = '100px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%)';
    toast.style.background = isError ? '#e94560' : '#0f3460';
    toast.style.color = 'white';
    toast.style.padding = '10px 20px';
    toast.style.borderRadius = '30px';
    toast.style.zIndex = '1000';
    toast.style.fontSize = '14px';
    toast.innerText = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 2000);
}

// فتح نافذة إضافة كاميرا
function openModal() {
    document.getElementById('cameraModal').classList.add('show');
}

function closeModal() {
    document.getElementById('cameraModal').classList.remove('show');
}

// إعادة تعيين الخريطة
function resetMap() {
    map.setView([userLocation.lat, userLocation.lng], 16);
    showToast('تم إعادة تعيين الخريطة');
}

// محاكاة السرعة (في التطبيق الحقيقي، ستجلب من GPS)
let currentSpeed = 0;
function simulateSpeed() {
    // محاكاة السرعة بناءً على حركة المستخدم (في التطبيق الحقيقي، ستكون من GPS)
    setInterval(() => {
        // في التطبيق الحقيقي، السرعة ستأتي من position.coords.speed
        // هنا نستخدم محاكاة بسيطة
        if (Math.random() > 0.7) {
            currentSpeed = Math.floor(Math.random() * 140) + 20;
            document.getElementById('speedValue').innerText = currentSpeed;
            
            // تغيير لون السرعة حسب القيمة
            const speedElement = document.getElementById('speedValue');
            if (currentSpeed > 120) {
                speedElement.style.color = '#ff0000';
            } else if (currentSpeed > 80) {
                speedElement.style.color = '#ff6600';
            } else {
                speedElement.style.color = '#e94560';
            }
        }
    }, 2000);
}

// تهيئة التطبيق
function init() {
    initMap();
    startTracking();
    simulateSpeed();
    
    // الأزرار
    document.getElementById('addCameraBtn').addEventListener('click', openModal);
    document.getElementById('confirmAddCamera').addEventListener('click', addCameraAtCurrentLocation);
    document.getElementById('closeModal').addEventListener('click', closeModal);
    document.getElementById('resetBtn').addEventListener('click', resetMap);
    document.getElementById('locationBtn').addEventListener('click', () => {
        map.setView([userLocation.lat, userLocation.lng], 16);
        showToast('تم التوسيط على موقعك');
    });
}

// بدء التطبيق
init();