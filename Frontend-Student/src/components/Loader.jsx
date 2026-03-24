import React from "react";

const Loader = ({ size = "default", text = "" }) => {
  const sizeClasses = {
    small: "h-6 w-6 border-2",
    default: "h-12 w-12 border-4",
    large: "h-16 w-16 border-4"
  };

  return (
    <div className="flex flex-col items-center justify-center w-full h-full py-12">
      <div 
        className={`animate-spin rounded-full ${sizeClasses[size] || sizeClasses.default} border-emerald-200 border-t-emerald-600`}
      ></div>
      {text && (
        <p className="mt-4 text-gray-600 text-sm">{text}</p>
      )}
    </div>
  );
};

export default Loader;





