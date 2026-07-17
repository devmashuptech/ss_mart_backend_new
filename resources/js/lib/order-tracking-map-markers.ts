type MarkerKind = 'store' | 'destination' | 'rider';

const cache = new Map<string, google.maps.Icon>();

const STORE_COLOR = '#FF8A3D';
const DESTINATION_COLOR = '#22C55E';
const RIDER_COLOR = '#E53935';
const RIDER_DARK = '#C62828';

function canvasToIcon(canvas: HTMLCanvasElement, width: number, height: number, anchorX: number, anchorY: number): google.maps.Icon {
    return {
        url: canvas.toDataURL('image/png'),
        scaledSize: new google.maps.Size(width, height),
        anchor: new google.maps.Point(anchorX, anchorY),
    };
}

function drawPinIcon(canvas: HTMLCanvasElement, fillColor: string, glyph: 'store' | 'home'): google.maps.Icon {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return { url: '', scaledSize: new google.maps.Size(42, 49), anchor: new google.maps.Point(21, 46) };
    }

    const width = 120;
    const height = 140;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    const headCenterX = width / 2;
    const headCenterY = 46;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(headCenterX, headCenterY + 5, 34, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headCenterX, headCenterY, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(headCenterX, headCenterY, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(headCenterX, height - 8);
    ctx.lineTo(headCenterX - 16, 72);
    ctx.lineTo(headCenterX + 16, 72);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = fillColor;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (glyph === 'store') {
        ctx.fillRect(headCenterX - 14, headCenterY - 4, 28, 16);
        ctx.beginPath();
        ctx.moveTo(headCenterX - 18, headCenterY - 4);
        ctx.lineTo(headCenterX, headCenterY - 14);
        ctx.lineTo(headCenterX + 18, headCenterY - 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(headCenterX - 10, headCenterY + 2, 6, 8);
        ctx.fillRect(headCenterX + 4, headCenterY + 2, 6, 8);
    } else {
        ctx.beginPath();
        ctx.moveTo(headCenterX, headCenterY - 14);
        ctx.lineTo(headCenterX + 16, headCenterY + 2);
        ctx.lineTo(headCenterX + 16, headCenterY + 14);
        ctx.lineTo(headCenterX - 16, headCenterY + 14);
        ctx.lineTo(headCenterX - 16, headCenterY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(headCenterX - 5, headCenterY + 2, 10, 10);
    }

    return canvasToIcon(canvas, 42, 49, 21, 46);
}

function drawRiderIcon(canvas: HTMLCanvasElement): google.maps.Icon {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        return { url: '', scaledSize: new google.maps.Size(52, 52), anchor: new google.maps.Point(26, 26) };
    }

    const size = 128;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    const centerX = size / 2;
    const centerY = size / 2;

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY + 6, 26, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = (color: string) => {
        ctx.fillStyle = color;
    };

    body(RIDER_COLOR);
    ctx.fillRect(centerX - 14, 77, 28, 22);

    ctx.fillRect(centerX - 17, 42, 34, 44);

    ctx.beginPath();
    ctx.moveTo(centerX, 18);
    ctx.lineTo(centerX + 14, 38);
    ctx.lineTo(centerX, 42);
    ctx.lineTo(centerX - 14, 38);
    ctx.closePath();
    ctx.fill();

    body('#1A1A1A');
    ctx.fillRect(centerX - 9, 28, 18, 8);

    body('#8B1A1A');
    ctx.fillRect(centerX - 11, 60, 22, 16);

    body(RIDER_DARK);
    ctx.beginPath();
    ctx.ellipse(centerX, 58, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = RIDER_DARK;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(centerX, 52);
    ctx.lineTo(centerX - 22, 36);
    ctx.moveTo(centerX, 52);
    ctx.lineTo(centerX + 22, 36);
    ctx.stroke();

    ctx.strokeStyle = '#1A1A1A';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(centerX - 26, 34);
    ctx.lineTo(centerX + 26, 34);
    ctx.moveTo(centerX - 26, 34);
    ctx.lineTo(centerX - 26, 40);
    ctx.moveTo(centerX + 26, 34);
    ctx.lineTo(centerX + 26, 40);
    ctx.stroke();

    body('#1A1A1A');
    ctx.beginPath();
    ctx.ellipse(centerX - 22, 78, 6, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(centerX + 22, 78, 6, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(centerX - 16, 36, 5, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(centerX + 16, 36, 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(centerX, 24, 3, 0, Math.PI * 2);
    ctx.fill();

    return canvasToIcon(canvas, 52, 52, 26, 26);
}

export async function loadOrderTrackingMarkerIcons(): Promise<Record<MarkerKind, google.maps.Icon>> {
    if (cache.has('store') && cache.has('destination') && cache.has('rider')) {
        return {
            store: cache.get('store')!,
            destination: cache.get('destination')!,
            rider: cache.get('rider')!,
        };
    }

    const canvas = document.createElement('canvas');
    const store = drawPinIcon(canvas, STORE_COLOR, 'store');
    const destination = drawPinIcon(canvas, DESTINATION_COLOR, 'home');
    const rider = drawRiderIcon(canvas);

    cache.set('store', store);
    cache.set('destination', destination);
    cache.set('rider', rider);

    return { store, destination, rider };
}

export function computeBearing(from: google.maps.LatLngLiteral, to: google.maps.LatLngLiteral): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const toDeg = (rad: number) => (rad * 180) / Math.PI;

    const lat1 = toRad(from.lat);
    const lat2 = toRad(to.lat);
    const dLng = toRad(to.lng - from.lng);

    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function distanceMeters(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const earthRadius = 6371000;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

export const TRACKING_MAP_COLORS = {
    nearbyFill: '#B8E6B8',
    nearbyStroke: '#7CB342',
    liveRoute: '#22C55E',
    plannedRoute: '#757575',
    store: STORE_COLOR,
    destination: DESTINATION_COLOR,
    rider: RIDER_COLOR,
};
