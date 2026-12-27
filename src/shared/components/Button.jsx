export default function Button({ variant = 'primary', className = '', children, ...props }) {
  return <button {...props} className={`button button--${variant} ${className}`}>{children}</button>;
}
