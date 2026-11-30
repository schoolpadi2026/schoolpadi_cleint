import * as React from "react";

const EMPTY_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='200' viewBox='0 0 320 200'%3E%3Crect width='320' height='200' fill='%23f1f5f9'/%3E%3Cpath d='M105 130l35-38 23 24 19-19 38 33H105z' fill='%23cbd5e1'/%3E%3Ccircle cx='132' cy='68' r='11' fill='%23cbd5e1'/%3E%3C/svg%3E";

// Plain browser image component. Local demo uploads use data URLs and never leave the browser.
export const Image = React.forwardRef(function Image(
  { src, fittingType = "fill", originWidth: _originWidth, originHeight: _originHeight, focalPointX: _focalX, focalPointY: _focalY, quality: _quality, onError, style, ...props },
  ref,
) {
  const [failedSource, setFailedSource] = React.useState(null);
  React.useEffect(() => setFailedSource(null), [src]);
  const hasFailed = failedSource === src;
  return (
    <img
      ref={ref}
      src={src && !hasFailed ? src : EMPTY_IMAGE}
      onError={(event) => {
        if (!hasFailed) setFailedSource(src || "");
        onError?.(event);
      }}
      data-empty-image={!src || undefined}
      data-error-image={hasFailed || undefined}
      style={{ objectFit: fittingType === "fit" ? "contain" : "cover", ...style }}
      {...props}
    />
  );
});
Image.displayName = "Image";
