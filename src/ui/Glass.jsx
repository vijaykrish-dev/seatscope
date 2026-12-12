import GlassSurface from './GlassSurface.jsx'

// One glass language for the whole product (GlassSurface supplied by Vijay):
//  - "chrome": refractive glass for floating controls over the 3D scene
//  - "panel":  the same glass rim around a matte warm off-white surface,
//              for anything people read or act on
export default function Glass({ children, variant = 'chrome', radius = 12, height = 'auto', width = '100%', className = '', ...rest }) {
  const panel = variant === 'panel'
  return (
    <GlassSurface width={width} height={height} borderRadius={radius} backgroundOpacity={panel ? 0.55 : 0.42}
      displace={0.5} distortionScale={-180} brightness={50} opacity={0.93} blur={11} saturation={1.15}
      className={`glass glass-${variant} ${className}`} {...rest}>
      {panel ? <div className="panel-surface">{children}</div> : children}
    </GlassSurface>
  )
}
