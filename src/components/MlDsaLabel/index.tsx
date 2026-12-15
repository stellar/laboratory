import { formatMlDsaLabel, MlDsaInfo } from "@/helpers/mlDsa";

import "./styles.scss";

/**
 * Tag that identifies a blob as ML-DSA (CAP-87) material, with its parameter
 * set and size.
 *
 * The label is derived from the size of the blob, so it also works when the
 * XDR doesn't name the credential type.
 */
export const MlDsaLabel = ({ info }: { info: MlDsaInfo }) => {
  return (
    <span
      className="MlDsaLabel"
      data-parameter-set={info.parameterSet}
      data-kind={info.kind}
    >
      {formatMlDsaLabel(info)}
    </span>
  );
};
