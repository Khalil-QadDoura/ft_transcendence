import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../api/client";
import { SessionContext } from "../../app/session";
import { companyApi } from "../companies/api";

// An employer is simply a user who created a company: there is no role field.
// Same query key as CompanyPage, so creating a company there updates this at once.
export function useCompany() {
  const session = useContext(SessionContext);
  return useQuery({
    queryKey: queryKeys.companies.me,
    queryFn: ({ signal }) => companyApi.get(signal),
    enabled: session === "authenticated",
    retry: false,
  });
}
