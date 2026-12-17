export const iconImag=(s:string):string=>{
    return s.slice(0,2)
}
export function getInitialsName(rawName:string,fullName:boolean=false,): string {

  // let rawName=sessionStorage.getItem("devmeet_name")||"US"
  if(fullName){
    return String(rawName).charAt(0).toUpperCase() +String(rawName).slice(1)
  }
  const parts = rawName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}