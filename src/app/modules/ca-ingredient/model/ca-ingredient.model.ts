import {CaIngredientCategory} from './ca-ingredient-category.model';

export interface CaIngredient {
  id: string;
  name: string;
  description: string;
  category: CaIngredientCategory;
  imageLink: string;
}
