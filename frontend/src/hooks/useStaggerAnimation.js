import { useEffect, useState } from "react";

/**
 * Hook to create staggered animation effects for child elements
 * @param {number} baseDelay - Base delay in milliseconds
 * @param {number} increment - Increment between each child in milliseconds
 * @returns {Object} - delay for current element
 */
export default function useStaggerAnimation(baseDelay = 0, increment = 50) {
  const [delay, setDelay] = useState(baseDelay);

  useEffect(() => {
    return () => {
      // Clean up if needed
    };
  }, []);

  return { delay };
}

export function StaggerContainer({ children, baseDelay = 0, increment = 50 }) {
  const childArray = Array.isArray(children) ? children : [children];

  return (
    <>
      {childArray.map((child, index) => {
        if (!child) return null;

        const childDelay = baseDelay + index * increment;

        return (
          <div
            key={index}
            style={{
              animation: `slide-in-up 0.5s ease-out backwards`,
              animationDelay: `${childDelay}ms`,
            }}
          >
            {child}
          </div>
        );
      })}
    </>
  );
}
