export async function fetchImageDataUrl(url:string, timeoutMs = 3500) {
    let source = String(url || "").trim();
    if (!source)
        return "";
    if (/^data:image\//i.test(source))
        return source;
    if (/^\/\//.test(source))
        source = `https:${source}`;
    if (!/^https?:\/\//i.test(source))
        return "";
    try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), timeoutMs);
        const response = await fetch(source, { signal: controller.signal, cache: "force-cache" });
        window.clearTimeout(timer);
        if (!response.ok)
            return "";
        const blob = await response.blob();
        if (!blob.size || blob.size > 2000000)
            return "";
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        return `data:${blob.type || "image/png"};base64,${btoa(binary)}`;
    }
    catch {
        return "";
    }
}
