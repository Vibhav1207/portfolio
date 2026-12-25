import mapleLeaf from "../assets/maple-leaf.svg";
import "../styles/leaves.css";

const LEAF_COUNT = 12;

export default function FallingLeaves() {
  return (
    <div className="global-leaves" aria-hidden="true">
      {Array.from({ length: LEAF_COUNT }, (_, index) => (
        <img src={mapleLeaf} className="global-leaf" key={index} alt="" decoding="async" />
      ))}
    </div>);
}
