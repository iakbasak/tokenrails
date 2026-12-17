export function Button({ variant = 'primary', ...props }) {
  return <button className={`button button--${variant}`} {...props} />
}
