import { useState, useRef, useEffect } from "react";

export default function Input({
  className = "",
  leftIcon,
  right,
  error = false,
  success = false,
  onFocus,
  onBlur,
  ...props
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [hasValue, setHasValue] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setHasValue(!!props.value || !!props.defaultValue);
  }, [props.value, props.defaultValue]);

  const handleFocus = (e) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    setHasValue(!!e.target.value);
    onBlur?.(e);
  };

  const handleChange = (e) => {
    setHasValue(!!e.target.value);
    props.onChange?.(e);
  };

  return (
    <div className={`field ${className} ${isFocused ? 'focused' : ''} ${error ? 'error' : ''} ${success ? 'success' : ''}`.trim()}>
      {leftIcon ? <span className={`icon ${leftIcon} ${hasValue ? 'active' : ''}`} /> : null}
      <input
        ref={inputRef}
        {...props}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
      />
      {right}
      <div className="input-border" />
      <div className="input-glow" />
    </div>
  );
}

