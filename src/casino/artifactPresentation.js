// Shared face treatment for battlefield and HTML portraits. Base artwork stays intact.
export const ARTIFACT_PRESENTATION = Object.freeze({
    faceOpacity: .62, faceCenterY: .54, faceRadiusX: .34, faceRadiusY: .31,
    pipGap: .18, pipRadius: .065
});
const P = ARTIFACT_PRESENTATION;
export const FACE_VEIL_TEXTURE = 'artifact-face-veil';
export const FACE_VEIL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><radialGradient id="fade"><stop offset="0" stop-color="#fffaf3" stop-opacity="${P.faceOpacity}"/><stop offset=".55" stop-color="#fffaf3" stop-opacity="${P.faceOpacity*.88}"/><stop offset="1" stop-color="#fffaf3" stop-opacity="0"/></radialGradient></defs><ellipse cx="256" cy="${P.faceCenterY*512}" rx="${P.faceRadiusX*512}" ry="${P.faceRadiusY*512}" fill="url(#fade)"/></svg>`;
export const FACE_VEIL_URL = `data:image/svg+xml;base64,${btoa(FACE_VEIL_SVG)}`;
