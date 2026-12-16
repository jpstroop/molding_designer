import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PHONE_WIDTH } from "../../../src/ui/events/usePhoneLayout";
import { usePhoneLayout } from "../../../src/ui/events/usePhoneLayout";
import { mediaQuery } from "../../support/mediaQuery";

function Layout(): JSX.Element {
  return <p>{usePhoneLayout() ? "phone" : "wide"}</p>;
}

describe("usePhoneLayout", () => {
  it("is false in a wide window", () => {
    render(<Layout />);
    expect(screen.getByText("wide")).toBeDefined();
  });

  it("is true in a window 600 px wide or narrower", () => {
    expect(PHONE_WIDTH).toBe("(max-width: 600px)");
    mediaQuery(PHONE_WIDTH, true);
    render(<Layout />);
    expect(screen.getByText("phone")).toBeDefined();
  });
});
