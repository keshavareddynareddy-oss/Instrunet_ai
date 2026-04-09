import { Children } from "react";

export default function StatsGrid({ children }) {
  const childArray = Children.toArray(children);

  return (
    <div className="grid4">
      {childArray.map((child, index) => (
        <div
          key={index}
          style={{
            animation: `slide-in-up 0.5s ease-out backwards`,
            animationDelay: `${index * 50}ms`,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

