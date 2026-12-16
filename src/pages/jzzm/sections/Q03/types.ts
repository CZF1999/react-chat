export type Profile = {
  nick: string;
  tags: string[]; // 对象内的数组
  name: {
    first: string;
    last: string;
    number: number[];
  };
};

export interface ChildProps {
  name: string;
  changeName: (name: string) => void;
}

export interface StructChildProps {
  items: string[];
  profile: Profile;
  addItem: (value: string) => void;
  removeItem: (index: number) => void;
  setNick: (nick: string) => void;
  addTag: (tag: string) => void;
  setNumberArr: (index: number, value: number) => void;
}
