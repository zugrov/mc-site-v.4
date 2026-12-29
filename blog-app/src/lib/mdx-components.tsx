import type { MDXComponents } from "mdx/types";
import { Children, isValidElement, type ReactNode } from "react";
import { CTA } from "@/components/blog/CTA";
import { Callout } from "@/components/blog/Callout";

export const mdxComponents: MDXComponents = {
  Callout,
  CTA,
  table: (props) => (
    <div className="blog-table-wrap tablewrap">
      <table className="blog-table" {...props} />
    </div>
  ),
  thead: (props) => <thead {...props} />,
  tbody: (props) => <tbody {...props} />,
  tr: (props) => <tr {...props} />,
  th: (props) => <th scope="col" {...props} />,
  td: (props) => <td {...props} />,
  img: ({ alt, ...props }) => (
    <img
      alt={alt ?? ""}
      loading="lazy"
      className="rounded-lg my-6 w-full"
      {...props}
    />
  ),
};

// The labels and total come from the existing printable MDX checklist, so
// correcting a signal in the article also corrects the interactive version.
export const scorecardComponents: MDXComponents = {
  ...mdxComponents,
  tr: ({ children, ...props }) => {
    const cells = Children.toArray(children);
    const values = cells.map((cell) =>
      isValidElement<{ children?: ReactNode }>(cell) ? cell.props.children : null,
    );
    if (cells.length !== 3 || values[2] !== "☐") return <tr {...props}>{children}</tr>;
    const id = "signal-" + Number(values[0]);
    return (
      <tr {...props}>
        <td>{Number(values[0])}</td>
        <td><label htmlFor={id}>{values[1]}</label></td>
        <td><label><input type="checkbox" id={id} /></label></td>
      </tr>
    );
  },
  p: ({ children, ...props }) => (
    <p {...props}>
      {Children.map(children, (child) => {
        const count = typeof child === "string" && child.match(/^\s*_+\s*\/\s*(\d+)\s*$/);
        return count ? <> <output id="signal-count" aria-live="polite">0 из {count[1]}</output></> : child;
      })}
    </p>
  ),
};
