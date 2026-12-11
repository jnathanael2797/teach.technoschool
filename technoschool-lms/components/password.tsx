"use client";
import { useState, type InputHTMLAttributes } from "react";
/** A password box with a Show button, so people can check what they typed. */
export function Password(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <span className="pw">
      <input {...props} type={show ? "text" : "password"} />
      <button type="button" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
    </span>
  );
}
